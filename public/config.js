// Public settings of the site. Everything in this file reaches every visitor, so no secret ever goes here.
// The Firebase key is a public identifier (limited in Google Cloud to hthr63-prog.github.io and to the
// services the site needs); the Firestore rules in firestore-cuvee.rules do the protecting.
// It stays empty in the repository: the publish workflow fills it in from the FIREBASE_API_KEY secret.
// With an empty key (as inside Claude) the app uses Claude's own accounts instead.
window.CUVEE_CONFIG = {
  firebase: {
    key: '',
    project: 'trip-split-91938'
  }
};
