import mongoose from "mongoose";
import { isWebUrl } from "../utils/isWebUrl.js";

export const PROJECT_STATUS = Object.freeze({
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  ARCHIVED: "ARCHIVED",
});

const projectSchema = new mongoose.Schema(
  {
    aceId: {
      type: String,
      trim: true,
      match: /^ACE[1-9]\d{2}$/,
      required() {
        // Allow unrelated edits to existing profiles that still lack an ID.
        return this.isNew || this.isModified("aceId");
      },
    },
    name: { type: String, trim: true, required: true },
    description: { type: String, trim: true, required: true, minLength: 10 },
    status: {
      type: String,
      set: (value) =>
        typeof value === "string"
          ? value.trim().toUpperCase().replaceAll("-", "_")
          : value,
      enum: Object.values(PROJECT_STATUS),
      default: PROJECT_STATUS.IN_PROGRESS,
    },
    screenshots: {
      type: [
        {
          url: { type: String, trim: true, required: true, validate: isWebUrl },
          publicId: String,
        },
      ],
      validate: {
        validator: (screenshots) =>
          screenshots == null || screenshots.every((screenshot) => screenshot != null),
        message: "Each screenshot must have a URL.",
      },
    },

    github: { type: String, trim: true, validate: isWebUrl },
    liveLink: { type: String, trim: true, validate: isWebUrl },
    explanationLink: { type: String, trim: true, validate: isWebUrl },
    coverImageUrl: { type: String, trim: true, validate: isWebUrl },
    coverImagePublicId: { type: String, trim: true },
  },
  { timestamps: true, collection: "projects" },
);

export const Project = mongoose.model("Project", projectSchema);
