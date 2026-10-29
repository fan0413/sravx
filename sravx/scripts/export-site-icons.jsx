// Resize the existing company mark only; never overwrite its source document.
var file = new File('E:/sravxapp/sravx/static/navigation/sravx-mark.png');
var existing = null;
for (var i = 0; i < app.documents.length; i++) {
  try { if (app.documents[i].fullName.fsName === file.fsName) existing = app.documents[i]; } catch (_) {}
}
var original = existing || app.open(file);
var work = original.duplicate('sravx-favicon-master');
if (!existing) original.close(SaveOptions.DONOTSAVECHANGES);
var units = app.preferences.rulerUnits, dialogs = app.displayDialogs;
var folder = new Folder(CODEX_PS_OUTPUT_DIR + '/site-icons');
if (!folder.exists) folder.create();
try {
  app.preferences.rulerUnits = Units.PIXELS;
  app.displayDialogs = DialogModes.NO;
  work.trim(TrimType.TRANSPARENT, true, true, true, true);
  var scale = 448 / Math.max(work.width.as('px'), work.height.as('px'));
  work.resizeImage(UnitValue(Math.round(work.width.as('px') * scale), 'px'), UnitValue(Math.round(work.height.as('px') * scale), 'px'), 72, ResampleMethod.BICUBICSHARPER);
  work.resizeCanvas(UnitValue(512, 'px'), UnitValue(512, 'px'), AnchorPosition.MIDDLECENTER);
  var logo = work.activeLayer;
  var backdrop = work.artLayers.add();
  var white = new SolidColor(); white.rgb.hexValue = 'FFFFFF';
  work.selection.selectAll(); work.selection.fill(white); work.selection.deselect();
  backdrop.move(logo, ElementPlacement.PLACEAFTER);
  work.flatten();
  for (var j = 0; j < 4; j++) {
    var size = [16, 32, 48, 180][j];
    var icon = work.duplicate('sravx-icon-' + size);
    try {
      icon.resizeImage(UnitValue(size, 'px'), UnitValue(size, 'px'), 72, ResampleMethod.BICUBICSHARPER);
      var options = new PNGSaveOptions(); options.compression = 6; options.interlaced = false;
      icon.saveAs(new File(folder.fsName + '/sravx-icon-v1-' + size + '.png'), options, true, Extension.LOWERCASE);
    } finally { icon.close(SaveOptions.DONOTSAVECHANGES); }
  }
} finally {
  work.close(SaveOptions.DONOTSAVECHANGES);
  app.preferences.rulerUnits = units; app.displayDialogs = dialogs;
}
'Site icons exported';
