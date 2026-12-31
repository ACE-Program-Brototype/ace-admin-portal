import { Router } from "express";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "../controllers/projectController.js";
import { protectStudent } from "../middleware/studentAuthMiddleware.js";
import { receiveProjectImages } from "../middleware/projectImages.js";

const router = Router();

router.use(protectStudent);

router
  .route("/")
  .get(listProjects)
  .post(receiveProjectImages, createProject);

router
  .route("/:id")
  .get(getProject)
  .patch(receiveProjectImages, updateProject)
  .delete(deleteProject);

export default router;
