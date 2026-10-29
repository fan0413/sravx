// Work on duplicates only: the supplied logo and any open user document stay intact.
var input = new File('E:/剪刀素材/logo/Srαvx-黑色激光雕刻Logo-透明底.png');
var existing = null;
for (var i = 0; i < app.documents.length; i++) {
  try { if (app.documents[i].fullName.fsName === input.fsName) existing = app.documents[i]; } catch (_) {}
}
var source = existing || app.open(input);
var master = source.duplicate('sravx-brand-20261018');
if (!existing) source.close(SaveOptions.DONOTSAVECHANGES);
var units = app.preferences.rulerUnits, dialogs = app.displayDialogs;
var folder = new Folder(CODEX_PS_OUTPUT_DIR + '/site-brand-20261018');
if (!folder.exists) folder.create();
function savePng(doc, name, compact) {
  // Tab icons use PNG-24; the tiny loading mark uses a compact 32-color palette.
  var options = new ExportOptionsSaveForWeb();
  options.format = SaveDocumentType.PNG; options.PNG8 = Boolean(compact);
  if (compact) { options.colors = 32; options.dither = Dither.NONE; options.transparencyDither = Dither.NONE; }
  options.transparency = true; options.interlaced = false; options.includeProfile = false;
  doc.exportDocument(new File(folder.fsName + '/' + name), ExportType.SAVEFORWEB, options);
}
try {
  app.preferences.rulerUnits = Units.PIXELS;
  app.displayDialogs = DialogModes.NO;
  var loading = master.duplicate('sravx-loading-lockup');
  try {
    loading.trim(TrimType.TRANSPARENT, true, true, true, true);
    var ratio = 240 / loading.width.as('px');
    loading.resizeImage(UnitValue(240, 'px'), UnitValue(Math.round(loading.height.as('px') * ratio), 'px'), 72, ResampleMethod.BICUBICSHARPER);
    savePng(loading, 'sravx-loading-v2.png', true);
  } finally { loading.close(SaveOptions.DONOTSAVECHANGES); }
  // The wordmark begins below y=1450 in this 2048px source; keep only the symbol
  // for 16–48px browser tabs, where lettering cannot be read reliably.
  master.crop([UnitValue(0, 'px'), UnitValue(0, 'px'), UnitValue(2048, 'px'), UnitValue(1450, 'px')]);
  master.trim(TrimType.TRANSPARENT, true, true, true, true);
  var scale = 460 / Math.max(master.width.as('px'), master.height.as('px'));
  master.resizeImage(UnitValue(Math.round(master.width.as('px') * scale), 'px'), UnitValue(Math.round(master.height.as('px') * scale), 'px'), 72, ResampleMethod.BICUBICSHARPER);
  master.resizeCanvas(UnitValue(512, 'px'), UnitValue(512, 'px'), AnchorPosition.MIDDLECENTER);
  var logo = master.activeLayer;
  var background = master.artLayers.add();
  var white = new SolidColor(); white.rgb.hexValue = 'FFFFFF';
  master.selection.selectAll(); master.selection.fill(white); master.selection.deselect();
  background.move(logo, ElementPlacement.PLACEAFTER);
  master.flatten();
  for (var j = 0; j < 4; j++) {
    var size = [16, 32, 48, 180][j];
    var icon = master.duplicate('sravx-tab-' + size);
    try {
      icon.resizeImage(UnitValue(size, 'px'), UnitValue(size, 'px'), 72, ResampleMethod.BICUBICSHARPER);
      savePng(icon, 'sravx-icon-v2-' + size + '.png');
    } finally { icon.close(SaveOptions.DONOTSAVECHANGES); }
  }
} finally {
  master.close(SaveOptions.DONOTSAVECHANGES);
  app.preferences.rulerUnits = units; app.displayDialogs = dialogs;
}
'Loading logo and symbol-only tab icons exported';
