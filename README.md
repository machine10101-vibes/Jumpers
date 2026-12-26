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

| Action | Desktop | Touch in landscape |
| --- | --- | --- |
| Look | Mouse or drag | Drag the playfield |
| Move and sprint | WASD, hold F to sprint | Left stick, push fully to sprint |
| Jump | Space | Up arrow |
| Primary and secondary | Left and right mouse | Fire and Alt |
| Utility and special | Shift and R | Move and Skill |
| Equipment | Q | Gear |
| Interact | E | Use |
| Pause and inspect build | P or Tab | Pause icon |

Click the field to capture the mouse. Escape releases it. The simulation pauses in inventory and trade menus. Reloading ends the run.

## Field guide

- **Striker** uses twin pistols, a piercing shot, a dash and eight guided rockets.
- **Kestrel** tracks targets in a broad cone, splits shots, vaults and showers an area with arrows.
- **Wraith** gets critical hits from stealth or behind a foe. Execution resets on a kill.
- **Foundry** switches between a rotor cannon and explosive shells with independent equipment slots. Bulldoze and Shock Piston clear space.

Hunt crawlers, airborne hunters and artillery constructs. Jump over ground warnings or leave the marked area. Cinder and Frost elites burn and slow you. Recover by avoiding damage. Kills grant gold and experience. Spend gold on chests, three-choice markets and drones. Shrines give two items and summon three elites.

The scrapper converts up to ten copies of one item into scrap. A printer exchanges one piece for its displayed item. A cauldron trades three for four copies. Review the exact payment before confirming. Scrap goes first. Rocket pods and arc relays can trigger each other once per hit chain.

Follow the orange beacon, activate the gate and hold the perimeter for 27 cumulative seconds. Kill the guardian and interact again to jump. Pressure rises with elapsed time and stages. On the fifth stage use an outer prong **before** activation to choose a harder Planet loop with more loot stations. Leave it aligned to the Moon to fight the Regent of Silence.

## Project layout

- `main.js` handles the hangar, inputs, audio and menus.
- `run.js` owns run state, skills, AI, loot and transitions.
- `rules.js` contains the kit data, item effects, scaling and economy rules.
- `world.js`, `foes.js` and `models.js` build and animate the 3D scene.
- `hud.js`, `icons.js` and `style.css` draw the interface.
- The Node tests exercise rules and run transitions using stubbed rendering and audio. Visual quality, frame rates and encounter balance still need device playtesting.

Three.js uses the MIT license. Barlow and Barlow Condensed use the SIL Open Font License. The build embeds their notices in the standalone page.
