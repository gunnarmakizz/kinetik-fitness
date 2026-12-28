// The real app, connected to a throwaway local database and sign-in service instead of the live ones
import path from 'node:path';
import base from '../vite.config.js';

export default {
  ...base,
  plugins: [...base.plugins, {
    name: 'kinetik-emulators',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('src/firebase.js')) return null;
      return `${code}
import { connectAuthEmulator } from 'firebase/auth';
import { connectFirestoreEmulator } from 'firebase/firestore';
connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
connectFirestoreEmulator(db, 'localhost', 8085);
window.__signIn = (sub) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true }))).then((r) => r.user.uid);
window.__signOut = () => signOut(auth);`;
    }
  }],
  build: { ...base.build, outDir: path.resolve(import.meta.dirname, 'dist') }
};
