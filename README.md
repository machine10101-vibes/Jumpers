# Jumpers

A single-player third-person roguelike for WebGL 2 browsers. Pick a jumper in the hangar, choose a difficulty and optional modifiers, then deploy. The game uses procedural meshes, generated effects, bundled fonts and synthesized sound. No account, server or downloaded art is required during play.

## Run locally

Use Node 22 or later with npm.

```sh
npm ci
npm test
npm start
```

Open [localhost on port 8080](http://127.0.0.1:8080). For an offline copy, run `npm run build` and open `dist/index.html` directly in a browser. The root HTML is the build template. Rebuild after editing source files.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Look | Mouse, drag or arrow keys | Drag the field or slide while holding Fire or Alt |
| Zoom out or in | Wheel down or up, or press − or + | Pinch together or spread two fingers on the field |
| Reset zoom | 0 | Cycle the magnifier back to Default |
| Level camera | C | Drag vertically |
| Move and sprint | WASD, hold F to sprint | Left stick, push fully to sprint |
| Jump | Space | Up arrow |
| Primary and secondary | Left and right mouse | Fire and Alt |
| Utility and special | Shift and R | Move and Skill |
| Equipment | Q | Gear |
| Interact | E | Use |
| Read terrain map | M | Pause → Terrain map |
| Take a cyan launch pad | Space or E | Up arrow or Use |
| Pause and inspect build | P or Tab | Pause icon |

Open **Controls & view** from the hangar or pause menu to set camera distance, adjust mouse and touch sensitivity separately, invert vertical aiming or switch F between hold and toggle. Preferences are saved in this browser when local storage is available. Zoom increases camera distance by up to 30%. The touch magnifier cycles through the original view, +15% and +30%. The camera moves closer near obstacles and returns to your chosen distance when clear.

Desktop play supports landscape, square and portrait windows. Resize during a run to adjust the view. On touchscreen computers the controls follow the last input, so a mouse click or keypress returns to desktop controls.

Click the field to capture the mouse. Escape releases it. The simulation pauses in inventory and trade menus. Reloading ends the run.

## Reading combat

Watch a creature’s stance as it lines up a strike. Crawlers draw back before lunging. Wisps aim and fold their vanes. Guardians lift both arms before a ground slam. Move when the warning locks. A stunned creature drops its attack. Watch the shell arc toward a mortar circle. Each red line in a guardian fan shows one incoming shot.

The red arc around the reticle points toward incoming damage. A brief orange flash shows which enemy took the hit. A critical hit gives a brighter flash and a larger gold number. White diagonal marks on the reticle confirm a hit. Gold marks signal a critical hit and red marks confirm a kill. Rewards arrive on the final hit, even while the creature is still falling.

## Field guide

- **Striker** uses twin pistols, a piercing shot, a dash and eight guided rockets.
- **Kestrel** tracks targets in a broad cone, splits shots, vaults and showers an area with arrows.
- **Wraith** gets critical hits from stealth or behind a foe. Execution resets on a kill.
- **Foundry** switches between a rotor cannon and explosive shells with independent equipment slots. Bulldoze and Shock Piston clear space.
- **Lancer** links two spear cuts to a piercing wave. Jet Vault clears incoming strikes and Maelstrom ends in a slam.
- **Comet** fires explosive shells, lays a line of blasts, uses recoil to escape and pulses a rail beam.
- **Vesper** flings twin crescents every fourth attack. Move while dashing to choose the escape direction. Nightfall cuts six times.
- **Bastion** follows two hammer swings with a shockwave. Raise the shield to block damage for two seconds or break the ground in front of you.
- **Orbit** pairs two star bolts with a gravity well, healing blink and delayed implosion.

Hold the primary attack to chain strikes. A cyan ring fills during windup. Adjust your aim before it fills. Gold brackets mark an assisted target. Melee combos reset after a short break. You can move while aiming.

When an enemy winds up, watch for a red sightline, a circle or a lane. Once the warning locks, leave it before the fill reaches the edge. You can jump over ground strikes. Move sideways out of beam lanes. A stun or stealth can break an enemy windup. Released wisp bolts and guardian volleys keep moving. A mortar shell is part of its ground warning and disappears if you interrupt the caster.

In the hangar or pause menu, cycle Graphics. High uses the display resolution. Ultra renders at up to 1.5 times that resolution per axis. Both stay within a 3840-pixel long edge and an 8.3-megapixel budget. High and Ultra also add selective bloom, contrast and sharpening. Adaptive skips the finishing pass, lowers resolution and disables dynamic shadows under load. The interface stays sharp in every mode.

Hunt crawlers, airborne hunters and artillery constructs. Jump over ground warnings or leave the marked area. Cinder and Frost elites burn and slow you. Recover by avoiding damage. Kills grant gold and experience. Spend gold on chests, three-choice markets and drones. Shrines give two items and summon three elites.

The scrapper converts up to ten copies of one item into scrap. A printer exchanges one piece for its displayed item. A cauldron trades three for four copies. Review the exact payment before confirming. Scrap goes first. Rocket pods and arc relays can trigger each other once per hit chain.

## Exploring the regions

Each region spans about 302 m on a side (91,260 m²). Climb on foot or use the 24 cyan launch pads to follow the outer ridges or cross the center. Each route has a return pad. You can fire in flight. Each of the three golden summit caches offers a free item and summons two elites when opened.

Defeat both marked elites from the same cache before changing regions to earn an extra upgrade. Press V, tap Upgrade, or choose it from Pause. Pick one of three items or decide later. Earned choices carry across regions for the rest of that run.

Keep kills within 5.5 seconds of each other to collect a bounty every fifth kill. Taking a hit resets the chain. Evading a hit with your movement skill refunds 30% of its cooldown once per use. The gold marker on a guardian’s health bar shows when it starts attacking faster.

- Driftwood Basin has shallow winding channels and wooded hills.
- Ember Shelf has sandstone mesas, dunes and a deep diagonal canyon.
- Glass Tundra has intersecting ice valleys and snow-covered ridges.
- Ion Depths has octagonal reactor decks and four radial trenches.
- Vesper Fields has curling ridges and gullies lined with giant lantern flowers.
- The Hollow Moon has overlapping impact craters and fractured columns.

The read-only map shows elevation, launch pads and your position. The gate moves between five possible clearings each visit. Scout for the red-orange particles rising above it. There are no waypoints or gate markers.

Activate the gate and hold the perimeter for 27 cumulative seconds. Kill the guardian and interact again to jump. Pressure rises with elapsed time and stages. On the fifth stage use an outer prong **before** activation to choose a harder Planet loop with more loot stations. Leave it aligned to the Moon to fight the Regent of Silence.

## Project layout

- `main.js` handles the hangar, inputs, audio and menus.
- `run.js` owns run state, enemy attacks, loot and transitions.
- `motion.js` poses the pilot from actual travel and attack timing. `impact.js` animates creatures, hit reactions and defeat.
- `combat.js` times survivor attacks and combos. `effects.js` builds ground warnings, weapon trails and impacts. `flight.js` draws curved shot trails, muzzle blasts and mortar shells.
- `rules.js` contains the kit data, item effects, scaling and economy rules.
- `terrain.js` defines the shared height fields and portal sites. `traversal.js` places launch pads, summit caches and loot. `atlas.js` draws the terrain map.
- `world.js` lays out the field. `scenery.js` builds the landmarks and `vista.js` shades the terrain and sky. The landscape and combat markers use the same height function.
- `foes.js` and `models.js` assemble the characters. `lens.js` handles the finishing pass before the HUD.
- `hud.js`, `icons.js` and `style.css` draw the interface.
- The Node tests exercise rules and run transitions using stubbed rendering and audio. Visual quality, frame rates and encounter balance still need device playtesting.

Three.js uses the MIT license. Barlow and Barlow Condensed use the SIL Open Font License. The build embeds their notices in the standalone page.

## Download and sign in

[Download Jumpers](https://machine10101-vibes.github.io/Jumpers/download/) or [play in a browser](https://machine10101-vibes.github.io/Jumpers/). Run `npm run landing` before `npm start` to preview the page at /download/ locally. The APK opens the loading screen and then pilot login. The Windows portable app and web game allow login in the hangar.

Pilots keep their settings and loadouts in local storage. A passphrase selects a local profile and does not protect against someone with access to the device or browser storage. Guest preferences use the original keys. Clearing app data deletes local profiles. There is no remote account, password recovery or sync between apps.

## Publishing updates

Use Node 22+, npm ci and npm test from the source checkout. Keep the private signing directory outside the checkout. Set JUMPERS_KEYS to its absolute path. It contains the encrypted update.pem, jumpers.p12 (alias jumpers) and a file named password containing the passphrase. The public verification key in native/update-public.pem must match the original installed launcher.

For a game-only update, run the following with an unused, increasing integer in place of 2.

```sh
npm run build
node native/pack.mjs 2
```

Publish dist/index.html, dist/download/build-2.html and dist/download/release.json together at their corresponding paths on gh-pages, omitting the dist prefix. Retain existing downloads, manifests' referenced game files, the landing page and .nojekyll. Never overwrite a numbered payload. If a fix requires a rollback, sign the previous game as a higher build. Check that production serves the exact signed file with CORS enabled.

Both launchers start with a self-contained game. They check the release manifest at startup, verify the game and metadata with RSA-PSS/SHA-256, and reverify the cached copy offline. They fall back to the included game without a valid update. Keep the HTML below 4 MB. Native launcher changes require a new download and consent. When announcing one, bump HOST in native/shell.html and shell in native/pack.mjs, increment the Android manifest versionCode and versionName, and update the Windows VERSIONINFO. Maintain game compatibility with the previous launcher during the transition.

## Rebuilding both launchers

Use Linux with Bash, zip, unzip, sha256sum, Java 17+, Android SDK Platform 35, Build Tools 35, Zig 0.13.0 and the extracted Microsoft.Web.WebView2 1.0.2903.40 NuGet SDK. Set these variables as absolute paths.

- ANDROID_JAR points to android.jar. BUILD_TOOLS points to the directory containing aapt2, d8, zipalign and apksigner. Optionally set ECJ_JAR to the Eclipse compiler jar to use it in place of javac.
- ZIG points to the zig executable. WEBVIEW2 points to the SDK root containing build/native and LICENSE.txt.
- Set JUMPERS_KEYS privately as described above.

Run `npm run release -- 3` with a fresh build number. In addition to the three game files, publish only download/index.html, download/Jumpers.apk, download/Jumpers.exe, download/Jumpers-Android.zip, download/Jumpers-Windows.zip and download/SHA256SUMS.txt from dist. Keep signing files, intermediate files and generated build directories private. Windows requires the x64 WebView2 Runtime. The EXE has no Authenticode signature. If signing with a trusted publisher certificate, run `bash native/downloads.sh` after signing to regenerate both ZIPs and checksums. Test fresh installation, offline startup, login and upgrades on both platforms.
