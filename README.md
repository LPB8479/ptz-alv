# Alveus PTZ Control

This is a community-built, open source tool for controlling the Alveus Sanctuary cameras.
The tool was originally created by Dansza and Wazix11.
This system only works for Windows systems. 

# Installation and Setup

- Install Nodejs https://nodejs.org

- Open the Code dropdown (green button) and click "Download ZIP".

- Extract the files and move the folder to your desired location.

- Run install.bat or "npm install" to install the Nodejs dependencies.

- Create Twitch OAuth key to use within the server.
 
  Use a site like https://twitchtokengenerator.com/ to create the required key.
  The following token keys are required:
  "chat:read" and "chat:edit"

- Run start-ptz.bat or "node server.js" to start the ptz server.
  Once the server is running open http://localhost:3000 in your browser.

- Click the Settings cog next to "Alveus PTZ" and then "Twitch Settings".
  Enter your twitch name and OAuth key


## To Update:
1. Close the ptz server.
2. Run update.bat and follow the instructions in the Command Prompt.
3. Restart the server.

## Vid View Controls
##### "click on" and "grid" must both be enabled for these shortcuts to work
- **`middle mouse click` over a cam:** Select that cam
- **`right click` over a cam:** Open zoom overlay
- `esc`**:** Exit overlay
- **`Shift + num[2-6]` or `Ctrl + num[2-6]`:** Swap the desired cam into slot 1
- **`-` / `+` or `scrollwheel up/down`:** Adjust zoom
- **`[` / `]` or `,` / `.`:** Adjust focus

#### If the selected cam is not correct when clicking on a slot with middle mouse button, run !scenecams (in "other" menu on left) and try again

### If you have any questions, feel free to message @lpb_84 on Twitch