/* Locked In: the shared database. Every board lives under boards/<code>/ in Firestore,
   and the database's own rules only open the one code this site was set up with. */
(function () {
  "use strict";
  var LI = window.LI;

  LI.backend = function (config, boardKey) {
    if (window.__LI_DB) return window.__LI_DB; // a stand-in used by the automated check
    var fb = window.firebase;
    if (!config || !fb || !fb.firestore) return null;
    if (!fb.apps.length) fb.initializeApp(config);
    var fs = fb.firestore(), root = "boards/" + boardKey + "/";
    var wrap = function (ref) {
      return {
        get: function () { return ref.get(); },
        set: function (d) { return ref.set(d); },
        update: function (d) { return ref.set(d, { merge: true }); }, // a deep merge, so one mark never replaces the rest
        delete: function () { return ref.delete(); }
      };
    };
    return {
      doc: function (path) { return wrap(fs.doc(root + path)); },
      collection: function (path) {
        var col = fs.collection(root + path);
        return {
          onSnapshot: function (next, error) { return col.onSnapshot({ includeMetadataChanges: true }, next, error); },
          get: function () { return col.get(); },
          doc: function (id) { return wrap(col.doc(id)); }
        };
      }
    };
  };
})();
