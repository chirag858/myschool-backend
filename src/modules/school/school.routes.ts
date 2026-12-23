import { Router } from 'express';

import { asyncHandler } from '../../lib/async-handler';
import { authenticate, requireRole } from '../../middleware/auth';
import { upload } from '../../middleware/upload';
import { validate } from '../../middleware/validate';
import { schoolController } from './school.controller';
import {
  codeCheckQuerySchema,
  createSchoolSchema,
  generateCodeQuerySchema,
  idParamSchema,
  modulesSchema,
  schoolsQuerySchema,
  statusSchema,
} from './school.validation';

/**
 * Mounted at /api/super-admin. Both platform roles (super_admin and
 * support_engineer) have full school management — create, status, modules,
 * delete — plus the plain listing reads the GPS Devices and School Reports
 * pages need for their school picker. Neither role has a fixed schoolId; the
 * controller does not tenant-scope these routes (see
 * transport-tracking/school-reports controllers).
 */
export const schoolRoutes = Router();

const readRoles = requireRole('super_admin', 'support_engineer');
const writeOnly = requireRole('super_admin', 'support_engineer');

schoolRoutes.use(authenticate);

schoolRoutes.get('/dashboard/stats', writeOnly, asyncHandler(schoolController.dashboardStats));

schoolRoutes.post(
  '/schools/upload-asset',
  writeOnly,
  upload.single('asset'),
  asyncHandler(schoolController.uploadAsset),
);

schoolRoutes.get(
  '/schools',
  readRoles,
  validate({ query: schoolsQuerySchema }),
  asyncHandler(schoolController.list),
);
schoolRoutes.get('/schools/list', readRoles, asyncHandler(schoolController.listLite));
schoolRoutes.get('/schools/activation-overview', writeOnly, asyncHandler(schoolController.activationOverview));
// Specific single-segment routes must precede the blanket '/schools/:id' below.
schoolRoutes.get(
  '/schools/generate-code',
  writeOnly,
  validate({ query: generateCodeQuerySchema }),
  asyncHandler(schoolController.generateCode),
);
schoolRoutes.get(
  '/schools/code-check',
  writeOnly,
  validate({ query: codeCheckQuerySchema }),
  asyncHandler(schoolController.checkCode),
);
schoolRoutes.post(
  '/schools',
  writeOnly,
  validate({ body: createSchoolSchema }),
  asyncHandler(schoolController.create),
);
schoolRoutes.get(
  '/schools/:id',
  writeOnly,
  validate({ params: idParamSchema }),
  asyncHandler(schoolController.detail),
);
schoolRoutes.patch(
  '/schools/:id/status',
  writeOnly,
  validate({ params: idParamSchema, body: statusSchema }),
  asyncHandler(schoolController.setStatus),
);
schoolRoutes.delete(
  '/schools/:id',
  writeOnly,
  validate({ params: idParamSchema }),
  asyncHandler(schoolController.remove),
);
schoolRoutes.get(
  '/schools/:id/modules',
  writeOnly,
  validate({ params: idParamSchema }),
  asyncHandler(schoolController.getModules),
);
schoolRoutes.put(
  '/schools/:id/modules',
  writeOnly,
  validate({ params: idParamSchema, body: modulesSchema }),
  asyncHandler(schoolController.setModules),
);
