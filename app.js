// Firebase Config - Replace with your own from Firebase Console
const firebaseConfig = {
  // Get this from https://console.firebase.google.com/
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  // ... etc
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// Global state
let currentUser = null;
let userProfile = null;

// Initialize
auth.onAuthStateChanged(async (user) => {
  if (user) {
    currentUser = user;
    document.getElementById('loading').classList.add('hidden');
    document.getElementById('auth').classList.add('hidden');
    
    // Check if user has profile
    const profileSnap = await db.collection('profiles').doc(user.uid).get();
    if (profileSnap.exists) {
      userProfile = profileSnap.data();
      showFeed();
    } else {
      showProfileUpload();
    }
  } else {
    document.getElementById('loading').classList.add('hidden');
    document.getElementById('auth').classList.remove('hidden');
  }
});

// Auth handlers
document.getElementById('anonSignIn').onclick = () => {
  auth.signInAnonymously();
};

document.getElementById('googleSignIn').onclick = () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider);
};

// Profile upload
document.getElementById('submitProfile').onclick = async () => {
  const name = document.getElementById('nameInput').value;
  const bio = document.getElementById('bioInput').value;
  const photoFile = document.getElementById('photoInput').files[0];
  
  if (!name || !photoFile) return alert('Name and photo required!');
  
  const photoRef = storage.ref(`photos/${currentUser.uid}`);
  await photoRef.put(photoFile);
  const photoUrl = await photoRef.getDownloadURL();
  
  await db.collection('profiles').doc(currentUser.uid).set({
    name, bio, photoUrl,
    score: 0, voteCount: 0,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  
  userProfile = { name, bio, photoUrl, score: 0, voteCount: 0 };
  showFeed();
};

// Show voting feed
async function showFeed() {
  document.getElementById('profile').classList.add('hidden');
  document.getElementById('feed').classList.remove('hidden');
  
  const profilesSnap = await db.collection('profiles')
    .where('uid', '!=', currentUser.uid)
    .orderBy('score', 'desc')
    .limit(10)
    .get();
  
  const list = document.getElementById('profilesList');
  list.innerHTML = '';
  
  profilesSnap.forEach(doc => {
    const data = doc.data();
    const div = createProfileCard(data, doc.id);
    list.appendChild(div);
  });
}

// Create profile voting card
function createProfileCard(profile, profileId) {
  const div = document.createElement('div');
  div.className = 'bg-gray-50 p-6 rounded-xl flex items-center space-x-4';
  div.innerHTML = `
    <img src="${profile.photoUrl}" class="w-20 h-20 rounded-full object-cover">
    <div class="flex-1">
      <h3 class="font-bold text-lg">${profile.name}</h3>
      <p class="text-gray-500 text-sm">${profile.bio}</p>
      <div class="flex items-center mt-2">
        <span class="text-2xl">${Math.round(profile.score / profile.voteCount) || 0}/10</span>
        <span class="ml-2 text-sm text-gray-500">(${profile.voteCount} votes)</span>
      </div>
    </div>
    <div class="flex space-x-2">
      ${[1,2,3,4,5,6,7,8,9,10].map(n => 
        `<button onclick="vote('${profileId}', ${n})" 
                class="w-8 h-8 rounded-full font-bold ${n <= (profile.score/profile.voteCount||0) ? 'bg-purple-500 text-white' : 'bg-gray-200'} hover:bg-purple-400">
          ${n}
        </button>`
      ).join('')}
    </div>
  `;
  return div;
}

// Vote function
window.vote = async function(profileId, score) {
  await db.collection('profiles').doc(profileId).update({
    score: firebase.firestore.FieldValue.increment(score),
    voteCount: firebase.firestore.FieldValue.increment(1)
  });
  showFeed(); // Refresh
}

// Leaderboard
document.getElementById('leaderboardBtn').onclick = async () => {
  document.getElementById('leaderboard').classList.remove('hidden');
  
  const topSnap = await db.collection('profiles')
    .orderBy('score', 'desc')
    .limit(20)
    .get();
  
  const list = document.getElementById('leaderboardList');
  list.innerHTML = '';
  topSnap.forEach((doc, i) => {
    const data = doc.data();
    const div = document.createElement('div');
    div.className = 'flex items-center justify-between py-4 border-b';
    div.innerHTML = `
      <div class="flex items-center space-x-4">
        <span class="text-2xl font-bold text-gray-400">${i+1}</span>
        <img src="${data.photoUrl}" class="w-12 h-12 rounded-full">
        <div>
          <h4 class="font-bold">${data.name}</h4>
          <p class="text-sm text-gray-500">${data.voteCount} votes</p>
        </div>
      </div>
      <span class="font-bold text-2xl">${Math.round(data.score / data.voteCount) || 0}</span>
    `;
    list.appendChild(div);
  });
};

document.getElementById('closeLeaderboard').onclick = () => {
  document.getElementById('leaderboard').classList.add('hidden');
};

function showProfileUpload() {
  document.getElementById('profile').classList.remove('hidden');
}
