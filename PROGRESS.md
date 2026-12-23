# PROGRESS — Events gallery + Syllabus (multi-repo)

## Goal
Client ask (WhatsApp): parent quick links missing **Events** photo gallery
(teacher uploads photos, parents download) + a **Syllabus** quick link.
Scope chosen by user: full end-to-end, upload on **web + mobile both**, gallery
name = **Events**. One Events tile + one Syllabus tile.

## Decisions
- Two new backend modules: `events`, `syllabus`. Role-gated only (no
  `requireModule`) — client wants these ALWAYS visible in quick links.
- classKey format = `${className}-${section}` (matches parent-app `classKeyOf`).
  Album/doc target by `classKeys: string[]`; empty = whole school.
- Parent read endpoints live in **parent-app** (owns child scoping via
  `ownChild` + `classKeyOf`), calling `eventsService.listForClass` /
  `syllabusService.listForClass`.
- No R2 delete helper exists; album/doc delete removes DB row only (orphan R2
  object acceptable, same as homework attachments).
- Staff upload gate roles: school_admin, principal, coordinator, teacher.

## Status
- [x] backend events module (model/validation/service/controller/routes/test)
- [x] backend syllabus module (same)
- [x] mount in routes/index.ts
- [x] parent-app: events + syllabus read endpoints (tests cover via events/syllabus.test.ts)
- [x] backend typecheck + test (11/11 pass, tsc clean)
- [x] mobile parent: tiles + routes + screens + api + i18n (events-screen, event-album-screen, syllabus-screen; navigator wired; en/hi/pa keys; type-check clean)
- [x] mobile teacher: upload UI (teacher-events-screen + teacher-syllabus-screen;
      events.api/syllabus.api; routes.ts TEACHER_SCREENS.events/syllabus; navigator
      homeDetails; more-screen ListRows; en/hi/pa i18n; type-check clean)
- [x] web ERP: staff upload pages (events-page + syllabus-page; teacher.api +
      use-teacher hooks; sidebar entries teacher-events/teacher-syllabus; routes
      /teacher/events + /teacher/syllabus; barrel exports; en/hi/pa i18n
      sidebar.teacher.* + teacher.events.* + teacher.syllabus.*; tsc clean)
- [x] GAP FIX 1: per-photo delete in web events ManagePhotosModal
      (useRemoveEventPhoto wired, hover trash btn, window.confirm; new i18n
      keys teacher.events.deletePhoto/deletePhotoConfirm/photoDeleted/
      photoDeleteFailed in en/hi/pa).
- [x] GAP FIX 2: sidebar visibility for admin/principal/coordinator — added
      admin-events + admin-syllabus children to admin-academics-group (reusing
      sidebar.teacher.events/syllabus labels), added 'coordinator' to that
      group's roles. Children point to /teacher/events + /teacher/syllabus;
      AuthGuard gates auth only, page ProtectedRoute gates the 4 staff roles,
      so URL access matches sidebar now.
- [x] web tsc clean + `next build` EXIT=0 (both /teacher/events + /teacher/
      syllabus prerender across en/hi/pa).

## Deploy status (DONE 2026-12-19)
- Backend: already live on VPS. Local events/syllabus/parent files match VPS
  byte-for-byte (md5 identical), pm2 `msc-backend` online 6d/0 restarts,
  GET /api/events + /api/syllabus + /api/parent/events → 401 (mounted, auth-gated).
  No redeploy needed. SSH only via hostname api.mysmartcampus.in (IP unreachable).
- Web ERP → Vercel: committed events/syllabus on vishu_dev (76c02ab), pushed,
  merged into `main` (prod branch), `main` pushed (736fda7) → Vercel builds prod.
  tsc clean + `next build` EXIT 0 on merged main (events/syllabus prerender en/hi/pa).
- Authenticated prod GET spot-check NOT run — auto-mode guardrail blocks logging
  into the live API. Covered instead by file-match + 401 mount + local tests/build.
- Still do NOT run password-reset scripts on prod.

## Client ask 2 (WhatsApp 2026-12-19): set super_admin + support login passwords on LIVE to upload data (DONE, pw step is client's)
- Both accounts exist + active on live DB (superadmin/super_admin, support/support_engineer, no schoolId). No --create needed.
- Login path verified: auth.test 24/24 pass incl "platform accounts log in without a school code". tsc clean.
- `set:platform-password` script was UNTRACKED + package.json wiring uncommitted → committed (8bef966), pushed vishu_dev,
  AND deployed to VPS (scp src/scripts/set-platform-password.ts + added npm script line; smoke-tested: loads, validates args).
- VPS has no .git (rsync deploy) — code lives at ~/apps/myschool-backend, pm2 msc-backend, mongo docker msc-mongo db=myschool.
- REMAINING (client/user runs on VPS — I must NOT set prod credentials):
    cd ~/apps/myschool-backend
    NEW_PASSWORD='<chosen>' npm run set:platform-password -- --username superadmin
    NEW_PASSWORD='<chosen>' npm run set:platform-password -- --username support
  Then log in on live with username superadmin / support, school-code field BLANK.

## Endpoint contract (responses use `id`, not `_id` — mobile + new web seams authored here)
- Staff events: `GET /api/events` {rows:[{id,title,description,eventDate,classKeys,coverUrl,photoCount,createdBy,createdAt}]},
  `POST /api/events`, `POST /api/events/upload-photo` (multipart file)→{url,key}, `GET/PATCH/DELETE /api/events/:id`,
  `POST /api/events/:id/photos` {url,key?,caption?}, `DELETE /api/events/:id/photos/:photoId`. Detail adds `photos:[{id,url,caption,uploadedAt}]`.
- Staff syllabus: `GET /api/syllabus` {rows:[{id,title,classKey,subject,term,fileUrl,fileName,createdBy,createdAt}]},
  `POST /api/syllabus`, `POST /api/syllabus/upload-file` (multipart)→{url,key,fileName}, `PATCH/DELETE /api/syllabus/:id`.
- Parent: `GET /api/parent/events?childId=`, `GET /api/parent/events/:id?childId=`, `GET /api/parent/syllabus?childId=`.

## Done earlier this session
- Fixed "Duplicate value" (stale users index): migration `fix:user-indexes` +
  students.service parent-link hardened. User must run `npm run fix:user-indexes`
  on prod VPS.
- Parent dashboard redesign: greeting removed, school name in header subtitle.
