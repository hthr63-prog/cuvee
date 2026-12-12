// Public settings of the site. Everything in this file reaches every visitor, so no secret ever goes here.
// The Firebase key is a public identifier (to be limited in Google Cloud to hthr63-prog.github.io and to the
// services the site needs); the Firestore rules in firestore-cuvee.rules do the protecting.
// Both stay empty in the repository: the publish workflow fills them in from the repository's secrets
// (FIREBASE_API_KEY and FIREBASE_PROJECT_ID) for Cuvée's own Firebase project.
// With an empty key (as inside Claude) the app uses Claude's own accounts instead.
window.CUVEE_CONFIG = {
  firebase: {
    key: '',
    project: ''
  }
};
