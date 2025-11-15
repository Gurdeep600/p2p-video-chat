# P2P Video Chat 🎥

A peer-to-peer video chat application built with Angular and WebRTC. This application allows users to create or join video chat rooms and communicate securely through direct peer-to-peer connections.

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 20.3.5.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Deployment Instructions 🚀

### Prerequisites

Before deploying, ensure you have the following installed:

1. **Node.js** (v18 or higher)
2. **npm** (comes with Node.js)
3. **Angular CLI** - Install globally:
   ```bash
   npm install -g @angular/cli
   ```
4. **Firebase CLI** - Install globally:
   ```bash
   npm install -g firebase-tools
   ```

### Firebase Setup

1. **Login to Firebase**:
   ```bash
   firebase login
   ```

2. **Initialize Firebase** (if not already done):
   ```bash
   firebase init
   ```
   - Select "Hosting"
   - Choose your Firebase project
   - Set public directory as: `dist/p2p-video-chat/browser`
   - Configure as single-page app: **Yes**
   - Set up automatic builds: **No**

3. **Verify Firebase Configuration**:
   - Check `.firebaserc` - should contain your project ID
   - Check `firebase.json` - should have hosting configuration
   - Check `src/environments/environment.prod.ts` - should have your Firebase config

### Build for Production

1. **Install Dependencies** (if not already installed):
   ```bash
   npm install
   ```

2. **Build the Project**:
   ```bash
   npm run build
   ```
   
   This will:
   - Compile TypeScript to JavaScript
   - Optimize and minify code
   - Generate production build in `dist/p2p-video-chat/browser/`
   - Replace environment files with production config

3. **Verify Build Output**:
   ```bash
   # Check if build directory exists
   ls dist/p2p-video-chat/browser
   ```
   
   You should see:
   - `index.html`
   - JavaScript bundles (main-*.js, polyfills-*.js)
   - CSS files (styles-*.css)
   - Other assets

### Deploy to Firebase Hosting

1. **Deploy the Application**:
   ```bash
   firebase deploy --only hosting
   ```

2. **Deploy Everything** (hosting + database rules):
   ```bash
   firebase deploy
   ```

3. **Verify Deployment**:
   After successful deployment, you'll see:
   ```
   + Deploy complete!
   Hosting URL: https://your-project-id.web.app
   ```

### Post-Deployment Verification

1. **Test the Live Application**:
   - Open the hosting URL in your browser
   - Test creating a room
   - Test joining from another device/browser
   - Verify video/audio works across different networks

2. **Check Firebase Console**:
   - Visit: https://console.firebase.google.com
   - Go to Hosting section to see deployment history
   - Check Realtime Database for signaling data

### Environment Configuration

The project uses two environment files:

- **Development**: `src/environments/environment.ts`
- **Production**: `src/environments/environment.prod.ts`

Production build automatically uses `environment.prod.ts` via `angular.json` configuration.

### Firebase Realtime Database Rules

Current rules allow open access for development. For production, update `database.rules.json`:

```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        ".read": true,
        ".write": true,
        ".validate": "newData.hasChildren(['creator', 'joiner'])"
      }
    }
  }
}
```

### Troubleshooting

#### Build Errors
- **Error**: "Cannot find module"
  - Solution: Run `npm install` to install dependencies

- **Error**: "Environment file not found"
  - Solution: Ensure `environment.prod.ts` exists in `src/environments/`

#### Deployment Errors
- **Error**: "Firebase CLI not found"
  - Solution: Install Firebase CLI: `npm install -g firebase-tools`

- **Error**: "Permission denied"
  - Solution: Run `firebase login` to authenticate

- **Error**: "Build directory not found"
  - Solution: Run `npm run build` before deploying

#### Runtime Issues
- **Video not working**: Check browser permissions for camera/microphone
- **Remote video not showing**: Verify TURN servers are accessible
- **Connection fails**: Check Firebase Realtime Database rules and network connectivity

### Quick Deploy Script

For faster deployment, you can create a script in `package.json`:

```json
"scripts": {
  "deploy": "npm run build && firebase deploy --only hosting"
}
```

Then simply run:
```bash
npm run deploy
```

### Deployment Checklist

- [ ] Firebase CLI installed and logged in
- [ ] Dependencies installed (`npm install`)
- [ ] Production environment file configured
- [ ] Build successful (`npm run build`)
- [ ] Build output verified in `dist/` directory
- [ ] Firebase project selected correctly
- [ ] Deployment successful
- [ ] Live site tested from different devices
- [ ] Video/audio working across networks

### Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

For Firebase Hosting documentation, visit: [Firebase Hosting Docs](https://firebase.google.com/docs/hosting)
