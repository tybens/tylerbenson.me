# My personal website.

This is my personal site. It is built with React and hosted through firebase. 


## Available Scripts

In the project directory, you can run:

### `yarn`

to install the dependencies.

### `yarn start`

to run the app in the development mode at [http://localhost:3000](http://localhost:3000)<br />

The page will reload if you make edits.<br />
You will also see any lint errors in the console.

### `yarn build`

Builds the app for production to the `build` folder.<br />
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.<br />
Your app is ready to be deployed!

## Layout

- `/` is the **paper world** (three.js, no build step), in `public/paper-world/`. `site.html` is the world; `index.html` there is "the making of" (press `c` in the world). `scripts/postbuild.js` copies `site.html` to the root `index.html` after `react-scripts build`.
- The original React site still builds as before and is served from `/app.html` for every other route (`/resume`, project pages).
- `/sandbox/calendar/` is the training calendar (static, Firestore-backed). Old `/projects/calendar` links redirect there (firebase.json).
