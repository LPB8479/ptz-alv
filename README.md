# Alveus PTZ Control

This is a community-built, open source tool for controlling the Alveus Sanctuary cameras.
The tool was originally created by Dansza and Wazix11.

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

- Under "Interface Settings" tick "Enable Full PTZ Perms" if you have ptzmove / ptztilt etc perms. Otherwise, tick "Enable Advanced Sub Controls"


## To Update:
Redownload the repo and replace the old files with the new ones.

### Upgrade NOTE:
Do not overwrite your existing config.json, public/hotkeys.json, public/custom-hotkeys.json, and public/custom-presets.json files with the template files from GitHub.
These files contain your custom configurations and presets. Overwriting them will revert your settings to the default values provided in the template files.

Overwriting public/cameras.json will remove your custom cam order but will add new presets and cams