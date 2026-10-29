// Run with the local Photoshop launcher; originals are opened read-only.
// Optional globals let another machine choose its own source/output folders.
var sourceRoot = typeof SRAVX_SOURCE_ROOT !== 'undefined' ? SRAVX_SOURCE_ROOT : 'E:/小程序素材/sucai/transparent';
var outputRoot = typeof SRAVX_OUTPUT_ROOT !== 'undefined' ? SRAVX_OUTPUT_ROOT : CODEX_PS_OUTPUT_DIR + '/showcase-selection/export';
var outputFolder = new Folder(outputRoot);
if (!outputFolder.exists) outputFolder.create();
var choices = [
  ['商品_69/002-gallery.png', 'silver-straight-v1', -38],
  ['商品_73/002-gallery.png', 'gold-straight-v1', -40],
  ['商品_67/002-gallery.png', 'silver-texture-v1', -38],
  ['商品_74/005-gallery.png', 'rainbow-texture-v1', -43],
  ['商品_60/002-gallery.png', 'black-gold-curve-v1', -34],
  ['商品_61/002-gallery.png', 'navy-curve-v1', 145],
  ['商品_63/001-cover.png', 'rose-texture-v1', 150],
  ['商品_68/002-gallery.png', 'perforated-straight-v1', -38],
  ['商品_70/002-gallery.png', 'silver-curve-v1', -40],
  ['商品_71/004-gallery.png', 'gold-handle-texture-v1', 145],
  ['商品_72/002-gallery.png', 'navy-texture-v1', 125],
  ['商品_75/003-gallery.png', 'silver-fine-texture-v1', -40],
  ['商品_76/003-gallery.png', 'blue-handle-curve-v1', -40]
];
var oldUnits = app.preferences.rulerUnits;
var oldDialogs = app.displayDialogs;
var results = [];
try {
  app.preferences.rulerUnits = Units.PIXELS;
  app.displayDialogs = DialogModes.NO;
  for (var i = 0; i < choices.length; i++) {
    var file = new File(sourceRoot + '/' + choices[i][0]);
    var existing = null;
    for (var j = 0; j < app.documents.length; j++) {
      try { if (app.documents[j].fullName.fsName === file.fsName) existing = app.documents[j]; } catch (_) {}
    }
    var original = existing || app.open(file);
    var work = original.duplicate('sravx-showcase-' + choices[i][1]);
    if (!existing) original.close(SaveOptions.DONOTSAVECHANGES);
    try {
      // Rotation and proportional resizing only: keep the actual product intact.
      work.trim(TrimType.TRANSPARENT, true, true, true, true);
      work.rotateCanvas(choices[i][2]);
      work.trim(TrimType.TRANSPARENT, true, true, true, true);
      work.resizeCanvas(work.width.as('px') * 1.06, work.height.as('px') * 1.04, AnchorPosition.MIDDLECENTER);
      for (var k = 0; k < 2; k++) {
        var height = k === 0 ? 900 : 480;
        var derivative = work.duplicate('sravx-web-' + height);
        try {
          derivative.resizeImage(undefined, UnitValue(height, 'px'), 72, ResampleMethod.BICUBICSHARPER);
          var desc = new ActionDescriptor(), format = new ActionDescriptor();
          format.putEnumerated(stringIDToTypeID('compression'), stringIDToTypeID('WebPCompression'), stringIDToTypeID('compressionLossy'));
          format.putInteger(stringIDToTypeID('quality'), 85);
          desc.putObject(stringIDToTypeID('as'), stringIDToTypeID('WebPFormat'), format);
          desc.putPath(stringIDToTypeID('in'), new File(outputRoot + '/' + choices[i][1] + '-' + height + '.webp'));
          desc.putBoolean(stringIDToTypeID('copy'), true);
          executeAction(stringIDToTypeID('save'), desc, DialogModes.NO);
          results.push(choices[i][1] + '-' + height + ': ' + derivative.width.as('px') + 'x' + height);
        } finally { derivative.close(SaveOptions.DONOTSAVECHANGES); }
      }
    } finally { work.close(SaveOptions.DONOTSAVECHANGES); }
  }
} finally {
  app.preferences.rulerUnits = oldUnits;
  app.displayDialogs = oldDialogs;
}
results.join('\n');
