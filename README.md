# JEE mock test portal

A student portal and an admin portal for JEE Main style tests. It works on one computer in a college lab, with no internet during the exam, or on an online server.

## Start it on a Windows computer

1. Install Node.js (LTS version, 22.13 or newer) from https://nodejs.org.
2. Double-click `start.bat`. The first start needs the internet to install packages.
3. The window shows the **admin password once**. Write it down.
4. Keep the window open. Closing it stops the portal.

On Linux or Mac: `cd backend`, `npm ci --omit=dev`, then `npm start`.

There is **one address**, `http://localhost:3000`, for students and admin. The Node backend serves the React frontend, so you start only the backend.

## Folders

| Folder | What is in it |
|---|---|
| `frontend/src` | React code: `student` (test pages), `admin` (admin pages), `Report.jsx` (result page), `Login.jsx`, `site.js` (college name), `style.css` |
| `frontend/dist` | The built frontend that the browser opens. Do not edit it by hand |
| `backend` | Node code: `server.js` (logins, timer, saving, ranks), `excel.js` (Excel files), `score.mjs` (marking rules), `samples`, `scripts` |
| `data` | Made at the first start: the database and pictures. Back this up, and never share it |

**After changing anything in `frontend/src` or `score.mjs`**, build the frontend again, then refresh the browser:

```
cd frontend
npm ci
npm run build
```

## Pages

| Page | Address |
|---|---|
| Admin | `http://localhost:3000/#admin` (Admin ID: `admin`) |
| Students, on this computer | `http://localhost:3000` |
| Students, on other computers | The address on the admin CBT Test page, such as `http://192.168.1.20:3000` |

If other computers cannot open the student address, allow Node.js through Windows Firewall for private networks.

## The website

| Admin page | What it does |
|---|---|
| Overview | Counts, quick actions, top three rankers, questions by subject |
| Questions | Add one by one with a live preview, or in bulk from Excel. Edit, delete, or correct a key |
| Students | The student list with last login, tests written and status. Add students, make passwords, suspend a login. Open a student to see every test and its analytics |
| CBT Test | Fix the date, time, duration and marks |
| Live view | Who is writing now. Unlock a login, add time, reopen a test |
| Results | Ranks and marks, analytics for each student, Excel file, show results to students |
| Settings | Admin password and backup |

Students see **Overview**, **CBT Test** and **Result**. The menu is hidden while a test is running.

## Prepare a test

1. **Questions:** press *New question paper*, then *Add a question* or *Upload Excel*. If an Excel row has a mistake, the page names the row and uploads nothing.
2. **Students:** upload the list, press *Make passwords* and print the slips. Passwords are shown only once.
3. **CBT Test:** press *Edit date & time* and choose the date and starting time. The end is set automatically, 3 hours later, and is the same for everyone. Then press **Publish**. Students see a test only after it is published.

The paper is locked when the first student starts. After that you can only correct an answer key.

To practise, use the two files in the `backend/samples` folder.

### Question file

| Column | What to type |
|---|---|
| Type | `MCQ` or `Numerical` |
| Key | `A` to `D`. For two accepted options, `B,D`. For numerical, `12.5` a range such as `12.4 to 12.6`, or two answers such as `13 or 15` |
| Question, options, solution | Plain text. Equations go between dollar signs in LaTeX: `$\frac{1}{2}mv^2$` |
| Question image, Solution image, Option A to D image | The exact picture file name, such as `q12.png` |
| Difficulty | `Easy`, `Medium` or `Hard` |

Excel superscripts and subscripts are lost on upload. Use LaTeX (`$x^2$`, `$H_2O$`) or a picture.

## On exam day

- Use **Live view** to see who is writing, not connected or submitted.
- A computer stopped: sign in on another one. After 1 minute it works by itself, or press *Help*, then *Unlock login*. Answers and time are kept.
- Time was lost: press *Help*, then add extra minutes.
- Submitted by mistake: press *Help*, then reopen the test.
- Students see their full result as soon as they submit. To hold it back, open *Edit date & time*, then *Change duration, marks or result*, before the test. You can also use *Show results to students* on the Results page.
- A key was wrong: correct it on the **Questions** page. Every student is re-scored.

## Before the real exam

1. In the `backend` folder, run `npm run loadtest` on the computer you will use. It sends 300 invented students through a test on temporary data, and must end with `PASSED`.
2. Do a trial with 20 to 30 real students in the real lab.
3. Connect the server computer by cable and to a UPS. Turn off sleep and automatic updates.
4. Download a backup before and after the exam (Settings).

## Put it online

The steps below are for Railway. Any host that runs a `Dockerfile` with a **permanent disk** also works.

```
npm i -g @railway/cli
railway login
railway init
railway up --detach
railway volume add --mount-path /data
railway domain
```

- Set the variable `ADMIN_PASSWORD` to a strong password on the service.
- The permanent disk must be at `/data`. Without it, everything is lost at each restart.
- Run **one** copy only. The database is a single file.
- Use the `https` address. Sign-in does not work over plain `http` there.
- To move your data: download a backup in **Settings** on your PC, then restore it in **Settings** on the website.
- Use only one of the two for an exam. The PC and the website do not share results.

| Setting | Meaning | Default |
|---|---|---|
| `PORT` | Port number | 3000 |
| `DATA_DIR` | Folder for the database and pictures | `data` |
| `ADMIN_PASSWORD` | Sets the admin password at every start | made at first start |
| `HTTPS` | `1` when the site uses https | off |

**Forgot the admin password?** Stop the portal and start it once with `ADMIN_PASSWORD` set.

## Good to know

- Marks: +4 and −1 by default, changeable for each test.
- Ranks: higher marks first. With equal marks, fewer wrong answers ranks higher.
- "Left the window" counts how often a student switched tab or minimised the browser. It does not block anything, and it is not proof of copying.
- Student passwords and the admin password are stored only as hashes.
