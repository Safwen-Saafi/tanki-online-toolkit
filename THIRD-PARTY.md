# Files made by other people

The [licence](LICENSE) of the Tanki Online ToolKit covers only what Safwan Saafi made. The files below belong to other people. They keep their own terms, and Safwan Saafi claims no right to them.

Paths are inside `extension/` (in the release zip: from its top folder) unless they say otherwise.

## From the game

Tanki Online, its name, its pictures, its sounds, its 3D files and its texts belong to the makers and the publisher of the game. These files come from the game, some of them made smaller, cut or recoloured:

- `old_pictures/`: the game's earlier augment pictures;
- `battle_tab_copy/`: pictures of the game's battle tab;
- `hud_editor/`: battle screenshots, and the game's button, effect and kill log icons, radar, team sign, map signs, the three lock marks, self-destruct stripe, target warning signs, XP sign and the pictures of the full screen, menu and battle table buttons;
- `hangars/`: the pictures and 3D files of the game's event hangars;
- `icons/` and `lobby/`: the game's icons, its logo and its battle mode pictures;
- `showroom/floor.png`: the floor of the skins preview page on the game's website;
- `sounds/container-*.mp3`: the game's sounds of an opening container;
- `hints/`: recordings of the game's screens;
- `data/`: the game's names, numbers and picture addresses;
- `flags/`: 8 of the 19 language flags;
- `prototypes/` in the repository: design drafts with pictures from the game, and a copy of the 3D viewer of the game's website.

The 3D containers and keys in `containers/` were made for this extension after the game's containers. Their design is the game's.

The augment texts that the bot publishes come from the Tanki Online Wiki (en.tankiwiki.com and ru.tankiwiki.com).

## Sounds

Each sound's author, source and terms are in the credits files beside the sounds: `sounds/*-CREDITS.txt` and `hangars/*-CREDITS.txt`. Two of them are under share-alike terms and stay under them: `hangars/rain-roof.webm` (CC BY-SA 3.0) and `hangars/thunder-loud.ogg` (CC BY-SA 4.0). Where a source is not known, the credits file says so. If one of those sounds is yours, please [open an issue](https://github.com/safwan-twizy/tanki-online-toolkit/issues): it will be credited or taken out.

## Flags

`flags/`: 11 of the 19 language flags were made from public flag drawings (https://flagcdn.com).

`row_flags/`: most of them made from the flag-icons set (https://github.com/lipis/flag-icons), MIT licence, its text is in `row_flags/LICENSE`.

## Program libraries

Inside `js/containers_3d.js`:

- three.js (https://github.com/mrdoob/three.js), Copyright © 2010-2024 three.js authors, MIT licence;
- meshoptimizer's decoder (https://github.com/zeux/meshoptimizer), Copyright © 2016-2024 Arseny Kapoulkine, MIT licence;
- ktx-parse (https://github.com/donmccurdy/KTX-Parse), Copyright © 2020 Don McCurdy, MIT licence;
- zstddec (https://github.com/donmccurdy/zstddec-wasm), Copyright © 2020 Don McCurdy, MIT licence, with Zstandard inside (https://github.com/facebook/zstd), Copyright © Meta Platforms, Inc. and affiliates, BSD licence.

In `containers/basis/`:

- the Basis Universal transcoder (https://github.com/BinomialLLC/basis_universal), by Binomial LLC, Apache License 2.0, its text is in `containers/basis/LICENSE`.

Used only to build, test or run the tools, and not shipped in the zip: the packages in `package.json` and `bot/package.json`, each under its own licence. The `.claude/skills/` folder holds the AI Blueprint workflow, which is not Safwan Saafi's work either.

### MIT licence

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### BSD licence (Zstandard)

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

- Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
- Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
- Neither the name Facebook, nor Meta, nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
