// Isolated-world content script: the extension world's part of the owner's console command __kaspStatus() (build-plan 34e,
// core/status.ts, the page's world). When the page posts kasp:status, it prints this world's feature boxes in the same console.
import { describeBoxes } from './box';
import { kaspMessages } from './messages';

kaspMessages.on('kasp:status', () => {
    console.log(`[KI-test][status] extension world boxes: ${describeBoxes()}`);
});
