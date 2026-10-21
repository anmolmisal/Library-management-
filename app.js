const seedBooks = [
  {id:1,title:"Clean Code",author:"Robert C. Martin",category:"Programming",cover:"cover-1",copies:3,available:2},
  {id:2,title:"The Pragmatic Programmer",author:"David Thomas",category:"Programming",cover:"cover-2",copies:2,available:1},
  {id:3,title:"Designing Data-Intensive Applications",author:"Martin Kleppmann",category:"Database",cover:"cover-3",copies:2,available:2},
  {id:4,title:"Learning React",author:"Alex Banks",category:"Web Development",cover:"cover-4",copies:3,available:3},
  {id:5,title:"Artificial Intelligence",author:"Stuart Russell",category:"AI / ML",cover:"cover-5",copies:2,available:0},
  {id:6,title:"Introduction to Algorithms",author:"Thomas H. Cormen",category:"Computer Science",cover:"cover-6",copies:2,available:1}
];
const get = (key, fallback) => JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let books = get("libra-books", seedBooks);
let user = get("libra-user", null);
if (localStorage.getItem("libra-auth-version") !== "2") {
  localStorage.removeItem("libra-session");
  localStorage.setItem("libra-auth-version", "2");
}
let session = get("libra-session", null);
let studentAccounts = get("libra-users", {});
const accountKey = email => String(email || "").trim().toLowerCase();
if (user?.email) {
  studentAccounts[accountKey(user.email)] = user;
  save("libra-users", studentAccounts);
}
if (session?.role === "user" && session.email) {
  user = studentAccounts[accountKey(session.email)] || (user?.email && accountKey(user.email) === accountKey(session.email) ? user : null);
}
let role = session?.role || "user";
let loans = [];
let history = [];
let favorites = [];
let notifications = [];
let currentView = "dashboard";
let adminActiveLoans = [];
if (localStorage.getItem("libra-theme") === "dark") document.body.classList.add("dark-mode");
const defaultNotifications = [{type:"normal",title:"Welcome to Libra",text:"Your student library account is ready to explore."},{type:"normal",title:"New arrivals",text:"Fresh books have been added to the Programming shelf."}];
function studentDataKey(key, email = user?.email) {
  return email ? `libra-${key}:${encodeURIComponent(accountKey(email))}` : `libra-${key}`;
}
function assignStudentData(key, value) {
  if (key === "loans") loans = value;
  else if (key === "history") history = value;
  else if (key === "favorites") favorites = value;
  else if (key === "notifications") notifications = value;
}
function loadStudentData(email, migrateLegacy = false) {
  const defaults = { loans: [], history: [], favorites: [2,4], notifications: defaultNotifications };
  for (const key of Object.keys(defaults)) {
    const scopedKey = studentDataKey(key, email);
    const stored = localStorage.getItem(scopedKey);
    if (stored !== null) {
      assignStudentData(key, JSON.parse(stored));
    } else {
      const legacy = migrateLegacy ? localStorage.getItem(`libra-${key}`) : null;
      const value = legacy === null ? defaults[key] : JSON.parse(legacy);
      assignStudentData(key, value);
      save(scopedKey, value);
    }
  }
}
function saveStudentData(key, value) {
  save(studentDataKey(key, role === "user" ? user?.email : null), value);
}
if (role === "user" && user?.email && accountKey(user.email) === accountKey(session?.email || user.email)) {
  loadStudentData(user.email, true);
} else {
  loans = get("libra-loans", []);
  history = get("libra-history", []);
  favorites = get("libra-favorites", [2,4]);
  notifications = get("libra-notifications", defaultNotifications);
}
const blankUser = () => ({ name: "Student", email: "", id: "", course: "", year: "" });
const currentProfile = () => role === "admin" ? { name: session?.name || "Administrator", email: session?.email || "", id: "ADMIN", course: "Administrator", year: "" } : (user || blankUser());

const view = document.querySelector("#view");
const initials = name => (name || "Student").split(" ").map(part => part[0]).join("").slice(0,2).toUpperCase();
const dateText = date => new Date(date).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"});
const daysLeft = date => {const due=new Date(date),today=new Date();if(Number.isNaN(due.getTime()))return NaN;due.setHours(0,0,0,0);today.setHours(0,0,0,0);return Math.round((due-today)/86400000)};
function authForm(){const admin=role==="admin";const signup=document.querySelector("#auth-form").dataset.signup==="true";document.querySelector("#auth-title").textContent=admin?"Administrator login":signup?"Create your student profile":"Welcome back";document.querySelector("#auth-subtitle").textContent=admin?"Manage the library collection and student loans.":signup?"Create an account, then sign in with your email and password.":"Choose how you want to continue.";document.querySelector("#auth-toggle").textContent=admin?"Use student login":signup?"Already have an account? Sign in":"New student? Create an account";document.querySelector("#auth-form").innerHTML=admin?`<div class="auth-form"><div class="auth-field"><label>Username</label><input name="email" type="text" value="anmol123" autocomplete="username" required></div><div class="auth-field"><label>Password</label><input name="password" type="password" autocomplete="current-password" required></div><button class="primary-btn auth-submit">Sign in as administrator</button></div>`:`<div class="auth-form">${signup?`<div class="auth-field"><label>Full name</label><input name="name" autocomplete="name" required></div>`:""}<div class="auth-field"><label>College email</label><input name="email" type="email" autocomplete="email" required></div><div class="auth-field"><label>Password</label><input name="password" type="password" autocomplete="${signup?"new-password":"current-password"}" ${signup?'minlength="8"':""} required></div>${signup?`<div class="auth-field"><label>Course</label><input name="course" placeholder="Computer Science" required></div><div class="auth-field"><label>Year</label><input name="year" placeholder="3rd Year" required></div>`:""}<button class="primary-btn auth-submit">${signup?"Create profile":"Student sign in"}</button></div>`;if(!admin&&!signup&&user)document.querySelector('#auth-form [name="email"]').value=user.email}
function showAuth(){document.querySelector("#auth-screen").style.display="grid";document.querySelector(".app-shell").style.display="none";document.body.classList.remove("admin-mode");document.querySelector("#auth-form").dataset.signup="false";document.querySelectorAll(".role-btn").forEach(btn=>btn.classList.toggle("active",btn.dataset.role===role));authForm()}
function enterApp(){if(role==="user"&&!user){showAuth();return}document.querySelector("#auth-screen").style.display="none";document.querySelector(".app-shell").style.display="flex";document.body.classList.toggle("admin-mode",role==="admin");currentView=role==="admin"?"admin-dashboard":"dashboard";if(role==="user")addDueDateReminders();render()}
function bindAuth(){
  document.querySelectorAll(".role-btn").forEach(btn=>btn.addEventListener("click",()=>{
    role=btn.dataset.role;
    document.querySelector("#auth-form").dataset.signup="false";
    authForm();
  }));
  document.querySelector("#auth-toggle").addEventListener("click",()=>{
    if(role==="admin"){
      role="user";
      document.querySelectorAll(".role-btn").forEach(btn=>btn.classList.toggle("active",btn.dataset.role==="user"));
    }else{
      const form=document.querySelector("#auth-form");
      form.dataset.signup=form.dataset.signup!=="true";
    }
    authForm();
  });
  document.querySelector("#auth-form").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=event.currentTarget,values=Object.fromEntries(new FormData(form)),signup=role==="user"&&form.dataset.signup==="true",button=form.querySelector(".auth-submit");
    button.disabled=true;
    try{
      const response=await fetch(`/api/auth/${signup?"register":"login"}`,{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(signup?values:{email:values.email,password:values.password,role})
      });
      const result=await response.json();
      if(!response.ok){
        if(signup&&response.status===409){
          form.dataset.signup="false";
          authForm();
          document.querySelector('#auth-form [name="email"]').value=values.email.trim();
          notify("Account already exists. Sign in with its password.","warning");
          return;
        }
        throw new Error(result.error||"Authentication failed.");
      }
      if(signup){
        user=result.user;
        studentAccounts[accountKey(user.email)]=user;
        save("libra-users",studentAccounts);
        save("libra-user",user);
        form.dataset.signup="false";
        authForm();
        document.querySelector('#auth-form [name="email"]').value=user.email;
        notify("Account created. Sign in with your new email and password.");
        return;
      }
      if(role==="admin"){
        session={role:"admin",name:result.user.name,email:result.user.email};
      }else{
        user=result.user;
        studentAccounts[accountKey(user.email)]=user;
        save("libra-users",studentAccounts);
        save("libra-user",user);
        loadStudentData(user.email);
        session={role:"user",email:user.email};
      }
      save("libra-session",session);
      enterApp();
    }catch(error){
      notify(error.message,"urgent");
    }finally{
      const currentButton=form.querySelector(".auth-submit");
      if(currentButton)currentButton.disabled=false;
    }
  });
}
function notify(message,type="normal"){const el=document.createElement("div");el.className=`toast ${type==="warning"?"warning":type==="urgent"?"urgent":""}`;el.textContent=message;document.querySelector("#toast-region").append(el);setTimeout(()=>el.remove(),3200)}
function syncUser(){const profile=currentProfile();if(role==="admin"){const ab=initials(profile.name);document.querySelector("#side-avatar").textContent=ab;document.querySelector("#top-avatar").textContent=ab;document.querySelector("#side-name").textContent=profile.name;document.querySelector("#side-course").textContent="Administrator";document.querySelector("#top-name").textContent=profile.name}else{const ab=initials(profile.name);document.querySelectorAll("#side-avatar,#top-avatar").forEach(el=>el.textContent=ab);document.querySelector("#side-name").textContent=profile.name;document.querySelector("#side-course").textContent=profile.course||"Student";document.querySelector("#top-name").textContent=profile.name}document.querySelector("#loan-badge").textContent=loans.length;document.querySelector("#notice-badge").textContent=notifications.length;document.querySelector("#notice-dot").classList.toggle("visible",notifications.length>0)}
function addNotice(title,text,type="normal"){notifications.unshift({title,text,type});saveStudentData("notifications",notifications);syncUser()}
function addDueDateReminders(){let changed=false;for(const loan of loans){const days=daysLeft(loan.due),reminderKey=`${loan.id}:${loan.due}`,overdue=days<0;if(!Number.isFinite(days)||days>3||notifications.some(note=>note.reminderKey===reminderKey))continue;notifications.unshift({type:overdue?"urgent":"warning",title:overdue?"Book overdue":"Book due soon",text:`${findBook(loan.bookId)?.title||"Your borrowed book"} is ${overdue?"overdue":days===0?"due today":`due in ${days} ${days===1?"day":"days"}`}.`,reminderKey});changed=true}if(changed){saveStudentData("notifications",notifications);syncUser()}}
function findBook(id){return books.find(book=>book.id===Number(id))}
function updateBook(id,delta){const book=findBook(id);if(book){book.available=Math.max(0,Math.min(book.copies,book.available+delta));save("libra-books",books)}}
async function borrow(id){const book=findBook(id);if(!book||book.available<1){notify("Sorry, this book is currently unavailable.","urgent");addNotice("Book unavailable",`${book?.title||"This book"} is currently unavailable.`,"urgent");return}const issue=new Date(),due=new Date(issue);due.setDate(issue.getDate()+7);try{const response=await fetch("/api/student-loans",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:currentProfile().email,bookId:book.id,bookTitle:book.title,bookAuthor:book.author,issuedAt:issue.toISOString(),dueDate:due.toISOString()})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Could not save this loan.");loans.push({id:Date.now(),serverId:result.id,bookId:book.id,issue:issue.toISOString(),due:due.toISOString(),studentEmail:currentProfile().email,studentName:currentProfile().name});updateBook(book.id,-1);saveStudentData("loans",loans);addNotice("Book borrowed successfully",`${book.title} is due on ${dateText(due)}.`);notify("Book borrowed successfully");render()}catch(error){notify(error.message,"urgent")}}
async function returnBook(id){const loan=loans.find(item=>item.id===Number(id));if(!loan)return;try{if(loan.serverId){const response=await fetch(`/api/student-loans/${loan.serverId}/return`,{method:"PATCH"});const result=await response.json();if(!response.ok)throw new Error(result.error||"Could not return this book.")}const book=findBook(loan.bookId);history.unshift({...loan,actualReturn:new Date().toISOString(),status:"Returned"});loans=loans.filter(item=>item.id!==Number(id));updateBook(loan.bookId,1);saveStudentData("loans",loans);saveStudentData("history",history);addNotice("Book returned successfully",`${book?.title||"The book"} has been added to your history.`);notify("Book returned successfully");render()}catch(error){notify(error.message,"urgent")}}
function toggleFavorite(id){id=Number(id);favorites=favorites.includes(id)?favorites.filter(item=>item!==id):[...favorites,id];saveStudentData("favorites",favorites);render()}
function adminDashboard(){return `<div class="page-head"><div><p class="eyebrow">Library administration</p><h1>Admin overview</h1><p>Manage the collection and keep track of student activity.</p></div><button class="primary-btn" data-view="manage-books">+ Add a book</button></div><div class="admin-stat-grid"><div class="stat-card"><span class="stat-icon">▦</span><strong>${books.length}</strong><span>Total titles</span></div><div class="stat-card"><span class="stat-icon">✦</span><strong>${books.reduce((sum,b)=>sum+b.available,0)}</strong><span>Available copies</span></div><div class="stat-card"><span class="stat-icon">▤</span><strong id="admin-active-loan-count">...</strong><span>Active loans</span></div></div><section class="panel"><div class="panel-head"><h2>Recent borrowed books</h2><button class="text-link" data-view="manage-users">View students & loans →</button></div><div id="admin-recent-loans"><div class="empty-state">Loading student loans...</div></div></section>`}
function manageBooks(){return `<div class="page-head"><div><p class="eyebrow">Collection controls</p><h1>Manage books</h1><p>Add new titles or update availability.</p></div><button class="outline-btn" data-export="books">Export books CSV</button></div><section class="panel" style="margin-bottom:18px"><form id="add-book-form" class="admin-form"><div class="form-field"><label>Book title</label><input name="title" required></div><div class="form-field"><label>Author</label><input name="author" required></div><div class="form-field"><label>Category</label><input name="category" required></div><div class="form-field"><label>Copies</label><input name="copies" type="number" min="1" value="1" required></div><button class="primary-btn">Add book</button></form></section><div class="table-wrap"><table class="data-table"><thead><tr><th>Book</th><th>Category</th><th>Copies</th><th>Available</th><th>Status</th><th>Actions</th></tr></thead><tbody>${books.map(book=>`<tr><td>${book.title}<br><small>${book.author}</small></td><td>${book.category}</td><td>${book.copies}</td><td>${book.available}</td><td><span class="status ${book.available?"":"expired"}">${book.available?"Available":"No copies"}</span></td><td><button class="outline-btn" data-edit-book="${book.id}">Edit</button> <button class="outline-btn" data-delete-book="${book.id}">Delete</button></td></tr>`).join("")}</tbody></table></div>`}
function manageUsers(){return `<div class="page-head"><div><p class="eyebrow">Student activity</p><h1>Students & loans</h1><p>Review registered students, borrowed books, issue dates, and due dates.</p></div><button class="outline-btn" data-export="admin-loans">Export active loans CSV</button></div><div class="grid-two"><section class="panel"><div class="panel-head"><h2>Student profiles</h2></div><div id="admin-student-list"><div class="empty-state">Loading student profiles...</div></div></section><section class="panel"><div class="panel-head"><h2>Active loans</h2></div><div id="admin-loan-list"><div class="empty-state">Loading active loans...</div></div></section></div>`}

function dashboard(){const soon=loans.filter(item=>daysLeft(item.due)<=3);const profile=currentProfile();return `<div class="hero"><div><p class="eyebrow">Monday, 05 September 2026</p><h1>Good morning, ${profile.name.split(" ")[0]}.</h1><p>Your reading journey starts here. What will you discover today?</p></div><span class="date-note">Fall semester · 2026</span></div><div class="stats"><div class="stat-card"><span class="stat-icon">▦</span><strong>${books.length}</strong><span>Total books in library</span></div><div class="stat-card"><span class="stat-icon">✦</span><strong>${books.reduce((sum,b)=>sum+b.available,0)}</strong><span>Available to borrow</span></div><div class="stat-card"><span class="stat-icon">▤</span><strong>${loans.length}</strong><span>Books on your account</span></div><div class="stat-card"><span class="stat-icon">◷</span><strong>${soon.length}</strong><span>Due soon</span></div></div><div class="grid-two"><section class="panel"><div class="panel-head"><h2>Currently reading</h2><button class="text-link" data-view="my-books">View all →</button></div>${loans.length?loans.slice(0,3).map(loanRow).join(""):`<div class="empty-state"><strong>Your shelf is waiting</strong>Browse the library and borrow a book to see it here.</div>`}</section><section class="panel"><div class="panel-head"><h2>Latest updates</h2><button class="text-link" data-view="notifications">See all →</button></div>${notifications.slice(0,3).map(notificationRow).join("")}</section></div>`}
function loanRow(loan){const book=findBook(loan.bookId), days=daysLeft(loan.due), cls=days<0?"urgent":days<=3?"warning":"ok";return `<div class="loan-row"><span class="book-thumb ${book.cover.replace("cover-","") === "2"?"blue":book.cover.replace("cover-","")==="3"?"purple":""}">${book.title.slice(0,2).toUpperCase()}</span><span><strong>${book.title}</strong><small>${book.author}</small></span><span class="due ${cls==="ok"?"ok":""}">${days<0?"Overdue":days===0?"Due today":`${days} ${days===1?"day":"days"} left`}</span></div>`}
function notificationRow(note){return `<div class="notice-card ${note.type}"><span class="notice-icon">${note.type==="urgent"?"!":note.type==="warning"?"◷":"✓"}</span><span><strong>${note.title}</strong><p>${note.text}</p></span></div>`}
function booksPage(){const categories=[...new Set(books.map(book=>book.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));return `<div class="page-head"><div><p class="eyebrow">Library collection</p><h1>Browse books</h1><p>Find your next idea, skill, or adventure.</p></div><button class="outline-btn" data-export="books">Export books CSV</button></div><div class="search-wrap"><label class="search-box">⌕<input id="book-search" placeholder="Search by title, author, or category..." /></label><select id="category-filter" class="category-select"><option>All categories</option>${categories.map(c=>`<option>${escapeHtml(c)}</option>`).join("")}</select></div><div id="book-grid" class="book-grid">${bookCards(books)}</div>`}
function bookCoverImage(book){const palettes=[["#e5a45f","#a84f50"],["#72b6ae","#235761"],["#9baee0","#494b83"],["#a9c879","#397252"],["#c4a4d2","#65446f"],["#d9bf73","#795a2d"]],colors=palettes[Math.abs(Number(book.id)||0)%palettes.length],category=String(book.category||"Library").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[char]));const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs><rect width="240" height="320" fill="url(#g)"/><circle cx="188" cy="92" r="66" fill="#fff" opacity=".14"/><path d="M-20 270 110 130l150 155v55H-20z" fill="#102c2c" opacity=".2"/><path d="M38 44v232" stroke="#fff" stroke-width="3" opacity=".35"/><text x="58" y="75" fill="#fff" font-family="Arial,sans-serif" font-size="12" letter-spacing="2">${category}</text><rect x="58" y="90" width="44" height="3" rx="2" fill="#fff" opacity=".7"/><circle cx="172" cy="208" r="30" fill="none" stroke="#fff" stroke-width="2" opacity=".75"/><path d="M155 208h34m-17-17v34" stroke="#fff" stroke-width="2" opacity=".75"/></svg>`;return `data:image/svg+xml,${encodeURIComponent(svg)}`}
function bookCards(list){if(!list.length)return `<div class="empty-state" style="grid-column:1/-1"><strong>No books found</strong>Try another title, author, or category.</div>`;return list.map(book=>`<article class="book-card"><div class="book-cover ${book.cover}"><img class="book-cover-image" src="${bookCoverImage(book)}" alt="Illustrated cover for ${escapeHtml(book.title)}"><button class="heart ${favorites.includes(book.id)?"saved":""}" data-favorite="${book.id}" aria-label="Toggle favorite">${favorites.includes(book.id)?"♥":"♡"}</button><span>${escapeHtml(book.title)}</span></div><h3>${escapeHtml(book.title)}</h3><p>${escapeHtml(book.author)} · ${escapeHtml(book.category)}</p><div class="card-meta"><span class="badge ${book.available?"":"unavailable"}">${book.available?"● Available":"● Not available"}</span><button class="borrow-btn" data-borrow="${book.id}" ${book.available?"":"disabled"}>${book.available?"Borrow book":"Unavailable"}</button></div></article>`).join("")}
function myBooks(){return `<div class="page-head"><div><p class="eyebrow">Your reading shelf</p><h1>My books</h1><p>Keep an eye on your active loans and due dates.</p></div><div class="page-actions"><button class="outline-btn" data-export="loans">Export loans CSV</button><button class="primary-btn" data-view="books">+ Browse books</button></div></div>${loans.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Book</th><th>Issue date</th><th>Return date</th><th>Remaining</th><th>Status</th><th></th></tr></thead><tbody>${loans.map(loan=>{const b=findBook(loan.bookId),d=daysLeft(loan.due),type=d<0?"expired":d<=3?"warning":"";return `<tr><td>${escapeHtml(b?.title||"Unknown book")}<br><small>${escapeHtml(b?.author||"")}</small></td><td>${dateText(loan.issue)}</td><td>${dateText(loan.due)}</td><td>${d<0?"Past due":d===0?"Due today":`${d} ${d===1?"day":"days"}`}</td><td><span class="status ${type}">${d<0?"Overdue":d===0?"Due today":d<=3?"Due soon":"Borrowed"}</span></td><td><button class="outline-btn" data-return="${loan.id}">Return</button></td></tr>`}).join("")}</tbody></table></div>`:`<div class="empty-state"><strong>No active loans</strong>Books you borrow will appear here with their return dates.</div>`}`}
function favoritesPage(){const saved=books.filter(book=>favorites.includes(book.id));return `<div class="page-head"><div><p class="eyebrow">Saved for later</p><h1>Favorites</h1><p>Your personal shortlist of books to explore.</p></div></div><div class="book-grid">${saved.length?bookCards(saved):`<div class="empty-state" style="grid-column:1/-1"><strong>No favorites yet</strong>Tap the heart on a book to save it here.</div>`}</div>`}
function historyPage(){return `<div class="page-head"><div><p class="eyebrow">Your activity</p><h1>Borrowing history</h1><p>A record of the books that have been part of your journey.</p></div></div>${history.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Book</th><th>Issue date</th><th>Return date</th><th>Actual return</th><th>Status</th></tr></thead><tbody>${history.map(item=>{const b=findBook(item.bookId);return `<tr><td>${b.title}<br><small>${b.author}</small></td><td>${dateText(item.issue)}</td><td>${dateText(item.due)}</td><td>${dateText(item.actualReturn)}</td><td><span class="status">Returned</span></td></tr>`}).join("")}</tbody></table></div>`:`<div class="empty-state"><strong>Your history is empty</strong>Returned books will be recorded here.</div>`}`}
function notificationsPage(){return `<div class="page-head"><div><p class="eyebrow">Stay informed</p><h1>Notifications</h1><p>Important updates about your books and the library.</p></div></div><section class="panel">${notifications.length?notifications.map(notificationRow).join(""):`<div class="empty-state">You're all caught up.</div>`}</section>`}
function profilePage(){const profile=currentProfile();if(role!=="admin"&&!user){return `<div class="page-head"><div><p class="eyebrow">Account settings</p><h1>My profile</h1><p>Keep your student details up to date.</p></div></div><section class="profile-card"><div class="empty-state"><strong>Sign in to view your profile</strong>Use your student account to manage your details.</div></section>`;}return `<div class="page-head"><div><p class="eyebrow">Account settings</p><h1>My profile</h1><p>Keep your student details up to date.</p></div></div><section class="profile-card"><div class="profile-banner"><span class="avatar large">${initials(profile.name)}</span><div><h2>${profile.name}</h2><p>${profile.email}</p></div></div><form id="profile-form"><div class="form-grid">${[["name","Full name"],["email","Email address"],["id","Student ID"],["course","Course"],["year","Year"]].map(([key,label])=>`<div class="form-field"><label for="${key}">${label}</label><input id="${key}" name="${key}" value="${profile[key]||""}" required></div>`).join("")}</div><div class="form-actions"><button class="primary-btn">Save changes</button></div></form></section>`}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]))}
function exportCsv(filename,headers,rows){const csv=[headers,...rows].map(row=>row.map(value=>`"${String(value??"").replace(/"/g,'""')}"`).join(",")).join("\r\n"),blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),0)}
function exportBooksCsv(){exportCsv("library-books.csv",["Title","Author","Category","Total copies","Available copies"],books.map(book=>[book.title,book.author,book.category,book.copies,book.available]))}
function exportLoansCsv(){const active=loans.map(loan=>{const book=findBook(loan.bookId);return[book?.title||"Unknown book",book?.author||"",dateText(loan.issue),dateText(loan.due),"","Active"]}),returned=history.map(loan=>{const book=findBook(loan.bookId);return[book?.title||"Unknown book",book?.author||"",dateText(loan.issue),dateText(loan.due),dateText(loan.actualReturn),"Returned"]});exportCsv("my-library-loans.csv",["Book","Author","Issue date","Due date","Actual return","Status"],[...active,...returned])}
function loanStatus(dueDate){const days=daysLeft(dueDate);return days<0?{label:"Overdue",className:"expired"}:days<=0?{label:"Due today",className:"warning"}:days<=3?{label:"Due soon",className:"warning"}:{label:"Borrowed",className:""}}
function adminLoanRecords(records){const olderLoans=loans.filter(loan=>!loan.serverId).map(loan=>{const book=findBook(loan.bookId);return{student_name:loan.studentName||"Unattributed older loan",student_email:loan.studentEmail||"Borrower details were not stored",book_title:book?.title||`Book #${loan.bookId}`,book_author:book?.author||"Author not recorded",issued_at:loan.issue,due_date:loan.due}});return[...records,...olderLoans].sort((a,b)=>Date.parse(b.issued_at)-Date.parse(a.issued_at))}
async function loadAdminActivity(){try{const response=await fetch("/api/admin/student-loans"),data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load student loans.");const activeLoans=adminLoanRecords(data.loans);adminActiveLoans=activeLoans;if(currentView==="admin-dashboard"){const count=document.querySelector("#admin-active-loan-count"),recent=document.querySelector("#admin-recent-loans");if(count)count.textContent=activeLoans.length;if(recent)recent.innerHTML=activeLoans.length?activeLoans.slice(0,6).map(loan=>{const status=loanStatus(loan.due_date);return `<div class="loan-row"><span class="book-thumb">${escapeHtml(loan.book_title.slice(0,2).toUpperCase())}</span><span><strong>${escapeHtml(loan.book_title)}</strong><small>${escapeHtml(loan.student_name)} (${escapeHtml(loan.student_email)}) · due ${dateText(loan.due_date)}</small></span><span class="status ${status.className}">${status.label}</span></div>`}).join(""):`<div class="empty-state"><strong>No active loans</strong>Borrowed books will appear here.</div>`}if(currentView==="manage-users"){const studentList=document.querySelector("#admin-student-list"),loanList=document.querySelector("#admin-loan-list");if(studentList)studentList.innerHTML=data.students.length?data.students.map(student=>`<div class="notice-card"><span class="avatar">${escapeHtml(initials(student.name))}</span><span><strong>${escapeHtml(student.name)}</strong><p>${escapeHtml(student.email)} · ${escapeHtml(student.course)} · ${escapeHtml(student.year)}</p></span></div>`).join(""):`<div class="empty-state">No student profiles yet.</div>`;if(loanList)loanList.innerHTML=activeLoans.length?`<div class="table-wrap"><table class="data-table admin-loans-table"><thead><tr><th>Student</th><th>Book</th><th>Issue date</th><th>Due date</th><th>Status</th></tr></thead><tbody>${activeLoans.map(loan=>{const status=loanStatus(loan.due_date);return `<tr><td><strong>${escapeHtml(loan.student_name)}</strong><br><small>${escapeHtml(loan.student_email)}</small></td><td><strong>${escapeHtml(loan.book_title)}</strong><br><small>${escapeHtml(loan.book_author)}</small></td><td>${loan.issued_at?dateText(loan.issued_at):"Not recorded"}</td><td>${loan.due_date?dateText(loan.due_date):"Not recorded"}</td><td><span class="status ${status.className}">${status.label}</span></td></tr>`}).join("")}</tbody></table></div>`:`<div class="empty-state">No borrowed books.</div>`}}catch(error){notify(error.message,"urgent");for(const id of ["admin-recent-loans","admin-student-list","admin-loan-list"]){const target=document.querySelector(`#${id}`);if(target)target.innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`}}}
function render(){const pages={dashboard:dashboard,books:booksPage,"my-books":myBooks,favorites:favoritesPage,history:historyPage,notifications:notificationsPage,profile:profilePage,"admin-dashboard":adminDashboard,"manage-books":manageBooks,"manage-users":manageUsers};if(role!=="admin"&&["admin-dashboard","manage-books","manage-users"].includes(currentView))currentView="dashboard";view.innerHTML=pages[currentView]();document.querySelectorAll(".nav-item").forEach(btn=>btn.classList.toggle("active",btn.dataset.view===currentView));document.querySelector("#page-kicker").textContent=currentView.replaceAll("-"," ").toUpperCase();syncUser();bindView();if(role==="admin"&&["admin-dashboard","manage-users"].includes(currentView))loadAdminActivity()}
function bindView(){
  document.querySelectorAll("[data-view]").forEach(el=>el.addEventListener("click",()=>{
    const nextView=el.dataset.view;
    if(role!=="admin"&&["admin-dashboard","manage-books","manage-users"].includes(nextView)){
      notify("Administrator access is required.","urgent");
      return;
    }
    currentView=nextView;
    document.querySelector(".sidebar").classList.remove("open");
    render();
  }));
  document.querySelectorAll("[data-borrow]").forEach(el=>el.addEventListener("click",()=>borrow(el.dataset.borrow)));
  document.querySelectorAll("[data-return]").forEach(el=>el.addEventListener("click",()=>returnBook(el.dataset.return)));
  document.querySelectorAll("[data-favorite]").forEach(el=>el.addEventListener("click",()=>toggleFavorite(el.dataset.favorite)));
  document.querySelectorAll("[data-export]").forEach(el=>el.addEventListener("click",()=>{if(el.dataset.export==="books")exportBooksCsv();else if(el.dataset.export==="loans")exportLoansCsv();else if(el.dataset.export==="admin-loans")exportCsv("active-library-loans.csv",["Student","Email","Course","Book","Author","Issue date","Due date"],adminActiveLoans.map(loan=>[loan.student_name,loan.student_email,loan.course,loan.book_title,loan.book_author,loan.issued_at?dateText(loan.issued_at):"Not recorded",loan.due_date?dateText(loan.due_date):"Not recorded"]))}));
  document.querySelectorAll("[data-edit-book]").forEach(el=>el.addEventListener("click",()=>{
    const book=findBook(el.dataset.editBook),title=prompt("Book title",book.title),author=prompt("Author",book.author);
    if(title&&author){book.title=title;book.author=author;save("libra-books",books);notify("Book updated");render();}
  }));
  document.querySelectorAll("[data-delete-book]").forEach(el=>el.addEventListener("click",()=>{
    books=books.filter(book=>book.id!==Number(el.dataset.deleteBook));
    save("libra-books",books);
    notify("Book deleted");
    render();
  }));
  const search=document.querySelector("#book-search"),filter=document.querySelector("#category-filter");
  if(search)search.addEventListener("input",filterBooks);
  if(filter)filter.addEventListener("change",filterBooks);
  const form=document.querySelector("#profile-form");
  if(form)form.addEventListener("submit",event=>{
    event.preventDefault();
    user=Object.fromEntries(new FormData(form));
    studentAccounts[accountKey(user.email)]=user;
    save("libra-users",studentAccounts);
    save("libra-user",user);
    syncUser();
    notify("Profile saved successfully");
    render();
  });
  const addForm=document.querySelector("#add-book-form");
  if(addForm)addForm.addEventListener("submit",event=>{
    event.preventDefault();
    const values=Object.fromEntries(new FormData(addForm)),copies=Number(values.copies);
    books.push({id:Date.now(),title:values.title,author:values.author,category:values.category,cover:"cover-1",copies,available:copies});
    save("libra-books",books);
    notify("Book added successfully");
    render();
  });
}
function filterBooks(){const term=document.querySelector("#book-search").value.toLowerCase(),category=document.querySelector("#category-filter").value;document.querySelector("#book-grid").innerHTML=bookCards(books.filter(book=>(book.title+" "+book.author+" "+book.category).toLowerCase().includes(term)&&(category==="All categories"||book.category===category)));bindView()}
document.querySelector("#mobile-menu").addEventListener("click",()=>document.querySelector(".sidebar").classList.toggle("open"));document.querySelector("#logout-btn").addEventListener("click",()=>{role="user";user=null;session=null;save("libra-session",null);showAuth()});document.querySelector("#theme-toggle").addEventListener("click",()=>{const dark=document.body.classList.toggle("dark-mode");localStorage.setItem("libra-theme",dark?"dark":"light");const button=document.querySelector("#theme-toggle");button.textContent=dark?"☀":"☾";button.setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode");button.title=dark?"Switch to light mode":"Switch to dark mode"});const themeButton=document.querySelector("#theme-toggle"),darkTheme=document.body.classList.contains("dark-mode");themeButton.textContent=darkTheme?"☀":"☾";themeButton.setAttribute("aria-label",darkTheme?"Switch to light mode":"Switch to dark mode");themeButton.title=darkTheme?"Switch to light mode":"Switch to dark mode";bindAuth();if(session&&((role==="user"&&user)||(role==="admin"))){enterApp()}else{showAuth()}
