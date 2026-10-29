// Local Photoshop derivative only; preserve the source and any user-open document.
var sourceFile = new File('E:/小程序素材/sucai/transparent/商品_62/001-cover.png');
var existing = null;
for (var i = 0; i < app.documents.length; i++) {
  try { if (app.documents[i].fullName.fsName === sourceFile.fsName) existing = app.documents[i]; } catch (_) {}
}
var original = existing || app.open(sourceFile);
var work = original.duplicate('sravx-home-comb-export');
if (!existing) original.close(SaveOptions.DONOTSAVECHANGES);
var previousUnits = app.preferences.rulerUnits;
try {
  app.preferences.rulerUnits = Units.PIXELS;
  work.trim(TrimType.TRANSPARENT, true, true, true, true);
  work.resizeCanvas(work.width.as('px') * 1.08, work.height.as('px') * 1.08, AnchorPosition.MIDDLECENTER);
  work.resizeImage(UnitValue(720, 'px'), undefined, 72, ResampleMethod.BICUBICSHARPER);
  var desc = new ActionDescriptor(), format = new ActionDescriptor();
  format.putEnumerated(stringIDToTypeID('compression'), stringIDToTypeID('WebPCompression'), stringIDToTypeID('compressionLossy'));
  format.putInteger(stringIDToTypeID('quality'), 85);
  desc.putObject(stringIDToTypeID('as'), stringIDToTypeID('WebPFormat'), format);
  desc.putPath(stringIDToTypeID('in'), new File(CODEX_PS_OUTPUT_DIR + '/showcase-selection/grooming-comb-v1.webp'));
  desc.putBoolean(stringIDToTypeID('copy'), true);
  executeAction(stringIDToTypeID('save'), desc, DialogModes.NO);
} finally {
  work.close(SaveOptions.DONOTSAVECHANGES);
  app.preferences.rulerUnits = previousUnits;
}
'Home comb export complete';
