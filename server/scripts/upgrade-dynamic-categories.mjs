// Run on the explicitly selected server. Credentials are loaded by the caller.
import mysql from 'mysql2/promise';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { saveClassification } from '../src/catalog/classification.js';

if (!['--rehearse','--apply'].includes(process.argv[2])) throw new Error('Use --rehearse or --apply explicitly.');
const c=await mysql.createConnection({host:process.env.MYSQL_HOST,port:Number(process.env.MYSQL_PORT),user:process.env.MYSQL_MIGRATION_USER,password:process.env.MYSQL_MIGRATION_PASSWORD,database:process.env.MYSQL_DATABASE});
const migration=readFileSync(new URL('../migrations/018_dynamic_tool_categories.sql',import.meta.url),'utf8');
try {
 if(process.argv[2]==='--rehearse') {
  // Temporary shadow tables are visible only to this connection, never business data.
  await c.execute('CREATE TEMPORARY TABLE categories (id BIGINT PRIMARY KEY,name VARCHAR(80),parent_id BIGINT NULL,deleted_at DATETIME NULL)');
  await c.execute("INSERT INTO categories VALUES (23,'Pro',NULL,NULL),(36,'弯鱼骨',23,NULL),(17,'Basic',NULL,NULL),(18,'直剪',17,NULL)");
  // MySQL cannot self-join one temporary table; mirror only the synthetic roots.
  await c.execute('CREATE TEMPORARY TABLE dynamic_category_roots LIKE categories');
  await c.execute('INSERT INTO dynamic_category_roots SELECT * FROM categories WHERE parent_id IS NULL');
  const rehearsal={execute:(sql,values)=>c.execute(sql.replace('LEFT JOIN categories root','LEFT JOIN dynamic_category_roots root'),values)};
  await c.execute("CREATE TEMPORARY TABLE product_classifications (product_id BIGINT PRIMARY KEY,series ENUM('basic','pro','master','accessories') NOT NULL,tool_group ENUM('straight','curved','thinning','fishbone','texturizing','accessories') NOT NULL,CHECK ((series='accessories' AND tool_group='accessories') OR (series<>'accessories' AND tool_group<>'accessories'))) ENGINE=InnoDB");
  await c.execute("INSERT INTO product_classifications VALUES (1,'basic','straight')");
  await c.execute(migration);
  await saveClassification(rehearsal,2,{categoryId:36,series:'pro',toolGroup:'category-36'});
  await assert.rejects(saveClassification(rehearsal,3,{categoryId:36,series:'basic',toolGroup:'category-36'}));
  await assert.rejects(saveClassification(rehearsal,3,{categoryId:36,series:'pro',toolGroup:'category-37'}));
  await assert.rejects(c.execute("INSERT INTO product_classifications VALUES (3,'accessories','category-36')"));
  const [rows]=await c.execute("SELECT product_id FROM product_classifications WHERE tool_group=?",['category-36']);
  assert.deepEqual(rows.map(x=>Number(x.product_id)),[2]);
  console.log('TEMPORARY_REHEARSAL_PASSED');
 } else {
  const [[column]]=await c.execute("SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='product_classifications' AND COLUMN_NAME='tool_group'");
  if(!column || !/^enum\(/.test(column.COLUMN_TYPE)) throw new Error('Unexpected pre-migration schema; inspect before applying.');
  const [[schema]]=await c.execute('SHOW CREATE TABLE product_classifications');
  const backup=process.argv[3];if(!backup || !backup.startsWith('/home/ubuntu/'))throw new Error('Controlled schema backup path required.');
  writeFileSync(backup,Object.values(schema)[1]+';\n',{mode:0o600,flag:'wx'});
  const totals=async()=>{const [[row]]=await c.execute("SELECT COUNT(*) AS count, BIT_XOR(CRC32(CONCAT_WS(':',product_id,series,tool_group))) AS checksum FROM product_classifications");return row;};
  const before=await totals();
  await c.execute('SET SESSION lock_wait_timeout=10');
  await c.execute(migration);
  assert.deepEqual(await totals(),before);
  const [[after]]=await c.execute("SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='product_classifications' AND COLUMN_NAME='tool_group'");
  assert.equal(after.COLUMN_TYPE,'varchar(64)');
  console.log('MIGRATION_APPLIED_ROWS_UNCHANGED',JSON.stringify(before));
 }
} finally {await c.end();}
