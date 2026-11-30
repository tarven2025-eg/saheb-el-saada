# مخطط Firestore

✍️ = يكتبها Cloud Functions فقط · 👤 = يكتبها صاحبها بقيود · 🔒 = لا يقرؤها أي عميل

| المجموعة | المعرّف | أهم الحقول | القراءة |
|---|---|---|---|
| `users` ✍️ | uid | email, displayName, employeeId, role, status | صاحبها، المدير |
| `employees` ✍️ | auto | employeeCode, fullName, email, positionId, department, family, accessRole, branchId, employmentDate, supervisorId, shiftId, weeklyOffDays, deviceUserId, status(active/invited/unlinked/suspended), uid, careerLevel, isDemo | صاحبها، مشرفه، المدير |
| `employees/{id}/history` ✍️ | auto | type, detailsAr, data, byName, at | صاحبها، المدير |
| `invites` ✍️ | auto | email, employeeId, status, expiresAtMs | المدير |
| `accessRequests` ✍️ | uid | fullName, email, positionId, branchId, status | صاحبها، المدير |
| `branches` ✍️ | id | code (SAADA2026), nameAr, active | المستخدمون المفعلون |
| `counters` 🔒 | employees | value | — |
| `systemSettings` ✍️ | billing / kpi / attendance / general / practicalTemplates | انظر shared/billing.ts و shared/kpi.ts | المفعلون (attendance للمدير) |
| `menuOverrides` ✍️ | menuItemId | allergens, allergensVerified, ingredientsNoteAr, servingInfoAr, extraGuestQuestions, commonMistakes, price, available, verificationStatus, history[] | المفعلون |
| `learningModules` ✍️ | pathId | approved, notes, reviewedBy | المفعلون |
| `questionBank` ✍️ | id | type, roles, competency, difficulty, prompt, choices, correct, explanation, reference, status, author, lastReviewedAt, approvedBy, stats{attempts, correct, choiceCounts{}} | المدير فقط |
| `examTemplates` ✍️ | auto | titleAr, kind, mode, roleFamilies, pools[], durationSeconds, passingPercent, maxAttempts, shuffleChoices, oralFollowUps, reviewAfterSubmit, supervisedOnly, active | المفعلون |
| `examEvents` ✍️ | auto | templateId, invitees[], present[], status | المدير، المدعوون |
| `examEventSecrets` 🔒 | eventId | accessCode | — |
| `examSessions` ✍️ | auto | employeeId, supervisorId, templateId, kind, mode, attemptNo, versionId, questions[] (بدون إجابات), answers, status, expiresAtMs, result, review (بعد التسليم), graded, oralFollowUps, integrityEvents, needsHumanReview, month, source(online/paper) | صاحبها، مشرفه، المدير |
| `examKeys` 🔒 | sessionId | key[] (الإجابات وترتيب الاختيارات) | — |
| `practicalAssessments` ✍️ | auto | employeeId, supervisorId, templateId, competenciesSnapshot, type, date, shift, month, ratings[{competencyId, rating, evidence}], percent, byCategory, observedSkill, specificBehavior, notes, recommendation, evaluatorUid/Name/Role, countsTowardKpi, status, amendments[] | صاحبها، مشرفه، المدير |
| `surpriseAssessments` ✍️ | auto | employeeId, kind, promptAr, status | المدير، المشرف؛ الموظف بعد الإكمال فقط |
| `developmentMeetings` ✍️ | auto | employeeId, month, strengths, improvementAreas, employeeFeedback, trainingCompleted, nextGoals[], managerRecommendations, heldBy, employeeAcknowledged | صاحبها، مشرفه، المدير |
| `developmentPlans` ✍️ | auto | employeeId, competencyId/Label, reasonAr, actions[], reassessmentDate, status(proposed/active/completed/cancelled), outcome | صاحبها، مشرفه، المدير |
| `trainingAssignments` ✍️ | auto | employeeId, kind, refId, titleAr, minutes, link, week, month, status, assignedBy | صاحبها، مشرفه، المدير |
| `trainingProgress` 👤 | employeeId | xp, xpDay, xpToday, badges[], cards{itemId: CardState}, lessonsDone, exercisesDone, rushBest, challengeBest | صاحبها، مشرفه، المدير |
| `practiceAttempts` ✍️ | auto | employeeId, kind, score, total (تدريب فقط) | صاحبها، المدير |
| `monthlyKPI` ✍️ | `{employeeId}_{YYYY-MM}` | result (المكونات والمعادلات والمصادر)، configSnapshot، locked، lockedBy، reopenHistory[] | صاحبها، مشرفه، المدير |
| `shifts` ✍️ | auto | nameAr, start, end, graceMinutes, earlyLeaveGraceMinutes, breakMinutes, overtimeAfterMinutes | المفعلون |
| `attendancePunches` ✍️ | `{device}_{pin}_{yyyymmddhhmmss}` | deviceId, deviceUserId, ts, type, source, employeeId, syncStatus, verification, ignored | المدير |
| `attendanceDays` ✍️ | `{employeeId}_{date}` | DayResult + excused, corrected, correctionIds, month | صاحبها، مشرفه، المدير |
| `attendanceCorrections` ✍️ | auto | employeeId, date, action, reason, by, before | المدير |
| `devices` ✍️ | SN | nameAr, protocol, model, firmware, modelVerified, enabled, lastSeenAt | المدير |
| `deviceSecrets` 🔒 | SN | secret (HMAC) | — |
| `deviceSyncLogs` ✍️ | auto | deviceId, protocol, received, inserted, duplicates, unmatched | المدير |
| `notifications` ✍️ | auto | uid, titleAr, bodyAr, link, read | صاحبها |
| `aiDrafts` ✍️ | auto | kind, titleAr, content, status | المدير، كاتبها |
| `auditLogs` ✍️ | auto | action, actorUid/Email/Role, targetType, targetId, details, at | المدير |

الفهارس المركبة في `firestore.indexes.json`. معظم الاستعلامات مساواة فقط ولا تحتاج فهارس.
