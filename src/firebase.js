
import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";


const firebaseConfig = {
  apiKey: "AIzaSyCZKMN88h9j_oQdKfpxWG_LqVSWEejR6Co",
  authDomain: "homebuddy-b942c.firebaseapp.com",
  databaseURL: "https://homebuddy-b942c-default-rtdb.firebaseio.com",
  projectId: "homebuddy-b942c",
  storageBucket: "homebuddy-b942c.firebasestorage.app",
  messagingSenderId: "428772289514",
  appId: "1:428772289514:web:56ed39957a07534144e093"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);