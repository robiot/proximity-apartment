# Astra House

[Open the live apartment](https://astra-house-tawny.vercel.app/) · Select **Invite** to copy the link for friends. Anyone with the link can join.

Explore the 12 rooms of apartment version 1 together. The scene from `../apartment/version1`, furniture and artwork are included here. Doors along walking routes stay open.

![Two players in the piano salon at dusk](docs/preview.webp)

## Play locally

Use Node.js 24 and a WebGL 2 browser. Run these commands in this directory.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Enter a name, choose **Robot** or **Human**, then select **Enter apartment**. Open the same link in another tab to try a second player. Use headphones when testing voice with two microphones.

The main link shares one apartment. Add `?room=friday` to use another one. **Invite** copies the current link. A room name separates groups, but anyone with the link can enter. Each apartment holds up to 12 players.

## Design your character

Pick a hoodie for your robot, or choose **Human → Customize** to open the Forma editor before joining.

![The human character editor overlooking the piano salon](docs/character.webp)

- **Face** adjusts skin tone, eyes, brows, nose, jaw, mouth and ears. **Body** sets your height and build. **Style** changes your haircut, hair color, stubble, T-shirt and jeans.
- Drag to rotate, scroll or pinch to zoom and Shift-drag to pan. Double-click the preview to center it. Type a value for a precise edit or double-click a slider label to reset it.
- Preview **Walk**, **Run** or a wave. Walking, running and turning in the apartment animate the same skeleton. Other players see the movements too.
- Use the folder button or drop a Forma JSON or GLB onto the editor to import its embedded settings. The download button saves a JSON preset. File contents stay on your device.
- **Done** saves the design in this browser. **Esc** cancels edits. Switching to a robot keeps your human design for later.

## Controls

| Action              | Controls                                                   |
| ------------------- | ---------------------------------------------------------- |
| Walk                | WASD, ↑ ↓, tap the floor or drag the touch stick           |
| Turn                | Drag the view, Q / E or ← →                                |
| Run                 | Hold Shift                                                 |
| Walk to a room      | P or select the minimap, then choose a destination         |
| Switch view         | V or scroll                                                |
| Toggle microphone   | M                                                          |
| Mute one person     | Open the player count and select their speaker             |
| Wave                | Space                                                      |
| Emotes              | G or the smiley, then choose a pose. Use 1–8 for shortcuts |
| Throw               | T or the named button near another player on the balcony   |
| Performance overlay | F                                                          |
| Help                | ?                                                          |

Wave, clap, dance, cheer, shrug, bow, flex or dab while standing or walking. Both human and robot mouths move with nearby speech. Each browser uses its existing voice meters to animate the faces.

On the balcony, move within 1.65 metres of another player to throw them over the railing. The button names the nearest eligible player. They respawn in the piano salon after about two seconds.

Settings change your display name, hoodie or T-shirt color, and lighting. Other players see your name and outfit. Lighting is personal.

## Share over the internet

Share the [live apartment](https://astra-house-tawny.vercel.app/) to play across devices. For a separate apartment, use a URL like [`?room=friday`](https://astra-house-tawny.vercel.app/?room=friday).

To publish updates, run `npm run deploy` from this directory. If Wrangler is signed out, log in first.

```sh
npx wrangler login
npm run deploy
```

The deployment includes the static site, Worker, and SQLite-backed `Apartment` Durable Object defined in [wrangler.jsonc](wrangler.jsonc). Share the resulting HTTPS link. To check the production build locally first, run `npm run build` and `npm run preview`.

### Vercel frontend

Import this repository into Vercel from the project root. [vercel.json](vercel.json) publishes only `dist/client`. The build uses the public Worker URL below by default. Set `VITE_MULTIPLAYER_URL` in Vercel to use a different Worker.

```dotenv
VITE_MULTIPLAYER_URL=https://strandvagen-multiplayer.robiot.workers.dev
```

In the Cloudflare Worker’s **Settings → Variables and Secrets**, set `FRONTEND_ORIGIN` to the exact production URL Vercel assigned, including `https://` and no path. Deploy the Worker setting. Preview domains have separate origins and cannot join by default.

Visits to the Worker root or `/index.html` redirect to `FRONTEND_ORIGIN` with the room query intact. The Worker still handles `/socket` and serves static assets. Leave `FRONTEND_ORIGIN` unset to serve the lobby directly from Cloudflare. Keep Cloudflare credentials and TURN secrets on Cloudflare.

### Voice

Microphones start off. You can listen without granting mic access. Voices pan with the view, sound muffled through walls and fade to silence at 8 metres. Microphone access needs localhost or HTTPS.

Open **Voice settings** with the waveform button in the lobby, the arrow beside the mic, or **Settings → Voice settings**. Choose a microphone and adjust voice volume. Browsers that support speaker selection also show an output picker. Your device choices stay in this browser.

**Test mic** shows your level privately. Close the panel to stop the test, then use the mic switch or press **M** in the apartment to talk. If a selected mic disconnects, the app waits for that device. Choose another input to switch immediately, or mute to cancel recovery. Voice connections retry automatically. **Reconnect** refreshes nearby calls without leaving the room.

Audio uses peer-to-peer WebRTC. The Durable Object routes connection messages and player positions. It never receives microphone audio. By default, connections use STUN. Some networks need a TURN relay. To enable the optional [Cloudflare Realtime TURN service](https://developers.cloudflare.com/realtime/turn/generate-credentials/), configure both Worker secrets after deployment.

```sh
npx wrangler secret put TURN_KEY_ID
npx wrangler secret put TURN_KEY_API_TOKEN
```

For local TURN testing use the same variables in an untracked `.dev.vars` file. The Worker issues short-lived credentials. Keep the API token out of the client.

## Development

- [worker/index.js](worker/index.js) routes each room to a [hibernatable Durable Object](https://developers.cloudflare.com/durable-objects/best-practices/websockets/). [worker/room.js](worker/room.js) restores users and call state from socket attachments, checks movement, and broadcasts changes.
- [src/client.js](src/client.js) sends 8-byte pose updates up to 15 times per second while moving. Walking is local and remote movement is interpolated. Voice pairs connect within 9 metres when at least one mic is on. They stop sending audio at 8 metres and disconnect at 10 metres.
- [src/apartment/render.js](src/apartment/render.js) culls rooms through doorways, adjusts resolution during motion and caches scene color and depth for avatar-only frames. The render loop sleeps when idle.
- [src/human](src/human) adapts the editor, assets and 16-bone rig from `../3d-model`. Only clients that select or encounter a human load the model. The room sends 33 appearance values on join or profile changes. Each browser animates the skeleton from movement and wave events.
- Run `npm run bake:human` after replacing `public/model/character.bin` to rebuild the two lighter mesh levels in `public/model/detail.bin`.
- After moving walls or furniture, run `npm run bake:floor` to regenerate the shared 5 cm collision grid. The server reads this grid without loading Three.js.
- Run `npm test` for movement, collision, audio falloff and room behavior. Use `npm run lint:fix`, `npm run format` and `npm run lint` for code quality.

## Credits

- Forma uses the [MakeHuman MPFB base mesh, targets and rig weights](https://github.com/makehumancommunity/mpfb2/tree/0bf1118c5918b60c6f86c7ad7f05fa3cf1012613/src/mpfb/data) and [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) from the CC0 pack. See [MPFB license section C](https://github.com/makehumancommunity/mpfb2/blob/0bf1118c5918b60c6f86c7ad7f05fa3cf1012613/LICENSE.md). The generated human assets and hairstyle previews are included here.
- [View of Stockholm-201185.jpg](https://commons.wikimedia.org/wiki/File:View_of_Stockholm-201185.jpg) by Jonatan Svensson Glad, Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The resized WebP panorama and dusk adaptation with a recolored sky and added city lights are distributed under the same license.
- Public domain art from The Metropolitan Museum of Art includes [Spring Morning in the Mountains](https://www.metmuseum.org/art/collection/search/45810), [Autumn Mountains](https://www.metmuseum.org/art/collection/search/51872), [Landscape with Four Pines](https://www.metmuseum.org/art/collection/search/51856) and [Silk Animal Carpet](https://www.metmuseum.org/art/collection/search/446642). Maps cropped and resized.
- Édouard Manet, [Chez Tortoni](https://commons.wikimedia.org/wiki/File:Édouard_Manet,_Chez_Tortoni.jpg), Isabella Stewart Gardner Museum, public domain.
- [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet), [Rosewood Veneer 02](https://polyhaven.com/a/rosewood_veneer_02) and [White Marble](https://polyhaven.com/a/white_marble) from Poly Haven, CC0. The wood textures are compressed and tinted.
- Instrument Serif and Manrope via Fontsource. Interface icons by Lucide.
