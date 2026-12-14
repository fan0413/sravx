import test from 'node:test';import assert from 'node:assert/strict';
import {horizontalSwipeStep} from '../common/horizontal-gestures.mjs';
test('gallery swipes require horizontal intent, leaving taps and vertical moves alone',()=>{
 assert.equal(horizontalSwipeStep(-90,5),1);assert.equal(horizontalSwipeStep(90,5),-1);
 assert.equal(horizontalSwipeStep(15,0),0);assert.equal(horizontalSwipeStep(10,90),0);assert.equal(horizontalSwipeStep(50,50),0);
});
