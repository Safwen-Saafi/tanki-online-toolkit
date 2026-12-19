// The garage main screen's Paints and Combos buttons (build-plan 38) send the game a category. The game's tab bar lights the tab
// whose category is the very same object, and the game's code holds two enums with a PAINT: a PAINT from the other one opened the
// Paints screen with no tab lit (so no Paints pose). This checks, on the saved game file, that the category our hook sends is one
// the tab bar's own list imports. Skipped without a saved game file, like game-file.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood, runInjector } from '../scripts/game-update-check/lib.mjs';
import { INJECTOR, ROOT } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;
const asPattern = (name) => name.replace(/\$/g, '\\$');

test("the Paints button sends the tab bar's own PAINT, and the Combos tab counts the bar's categories", { skip }, async () => {
    const code = fs.readFileSync(saved.file, 'utf8');
    const run = await runInjector(INJECTOR, code, saved.name);
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    const sent = /window\.__kaspGarageOpen=function\(c\)\{var v=c==="PAINT"\?[\w$]+\.\$_\$\.([\w$]+)\(\)/.exec(run.patchedCode);
    assert.ok(sent !== null, 'no __kaspGarageOpen line in the edited game code');
    // the tab bar's list (this.<field>=f([a(),b(),...]) in the module of its items function) and the export key each name imports
    // the garage's bar, the one patchComboTab edits (other tab bars start the same way)
    const items = /n\.items=function\(t\)\{for\(var n=[\w$]+\(\)\.([\w$]+),i=[\w$]+\([\w$]+\(n,10\)\),r=n\.[\w$]+\(\);r\.[\w$]+\(\);\)\{var e=r\.[\w$]+\(\),u=[\w$]+\(e\),s=[\w$]+\(t,e\),[\w$]+=t\./.exec(code);
    assert.ok(items !== null, "the tab bar's items function is not in the saved game file");
    const own = code.lastIndexOf(':(t,n,i)=>{!function(', items.index);
    const list = new RegExp(String.raw`this\.${asPattern(items[1])}=[\w$]+\(\[((?:[\w$]+\(\),?)+)\]\)`).exec(code.slice(own, items.index));
    assert.ok(list !== null, "the tab bar's category list is not in the saved game file");
    const head = code.slice(own, own + 400000);
    const keys = list[1].split(',').map((call) => new RegExp(String.raw`[,;\s]${asPattern(call.slice(0, -2))}=[\w$]+\.\$_\$\.([\w$]+)[,;]`).exec(head)?.[1]);
    assert.ok(keys.includes(sent[1]), `PAINT is sent as key ${sent[1]}, the tab bar imports ${keys.join(', ')}`);
    assert.match(run.patchedCode, /__kaspCombosTab\.index\([^;]*function\(l\)\{for\(var k=0,w=l\./);
});
