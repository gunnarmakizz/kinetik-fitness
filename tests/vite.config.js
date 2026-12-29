// The real app, connected to a throwaway local database and sign-in service instead of the live ones
import path from 'node:path';
import base from '../vite.config.js';

export default {
  ...base,
  plugins: [...base.plugins, {
    name: 'kinetik-emulators',
    enforce: 'pre',
    transform(code, id) {
      // Lets a test set window.__crash to act out a rare crash inside the database library
      if (id.includes('@firebase/firestore/dist/') && code.includes('(!!e, 49232)')) return code.replace('(!!e, 49232)', '(!!e && !window.__crash, 49232)');
      if (!id.endsWith('src/firebase.js')) return null;
      return `${code}
import { connectAuthEmulator } from 'firebase/auth';
import { connectFirestoreEmulator, waitForPendingWrites } from 'firebase/firestore';
connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
connectFirestoreEmulator(db, 'localhost', 8085);
window.__signIn = (sub) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true }))).then((r) => r.user.uid);
window.__signOut = () => signOut(auth);
window.__allSaved = () => waitForPendingWrites(db);`;
    }
  }],
  build: { ...base.build, outDir: path.resolve(import.meta.dirname, 'dist') }
};
