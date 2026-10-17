import { Request, Response } from "express";
import { Types } from "mongoose";
import { Project } from "../models/Project";
import { Application } from "../models/Application";
import { slugify, escapeRegex } from "../models/_shared/common";
import { toProductDTO } from "./product.controller";

export interface ProjectCardDTO {
  id: string;
  slug: string;
  title: string;
  kind: string;
  location?: string;
  scope?: string;
  coverUrl?: string;
  applicationIds: string[];
  year?: number;
  isFeatured: boolean;
}

export interface ProjectDTO extends ProjectCardDTO {
  description?: string;
  photos: { url: string; alt?: string; caption?: string }[];
  applications: { id: string; name: string; slug: string }[];
  productsUsed: any[];
  beforeAfter: {
    title?: string;
    before?: { url: string; caption?: string };
    after?: { url: string; caption?: string };
  }[];
  clientName?: string;
  showClientName: boolean;
}

export function toProjectCardDTO(doc: any): ProjectCardDTO {
  const locParts = [doc.location?.area, doc.location?.city].filter(Boolean);
  const location = locParts.length > 0 ? locParts.join(", ") : undefined;
  const coverUrl =
    doc.photos && doc.photos.length > 0
      ? doc.photos[doc.coverIndex || 0]?.url || doc.photos[0]?.url
      : undefined;

  const applicationIds = (doc.applications || []).map((app: any) =>
    typeof app === "object" ? app._id?.toString() || app.id : app.toString()
  );

  return {
    id: doc._id?.toString() || doc.id,
    slug: doc.slug,
    title: doc.title,
    kind: doc.kind || "supply",
    location,
    scope: doc.scope,
    coverUrl,
    applicationIds,
    year: doc.year,
    isFeatured: !!doc.isFeatured,
  };
}

export function toProjectDTO(doc: any): ProjectDTO {
  const card = toProjectCardDTO(doc);

  const applications = (doc.applications || []).map((app: any) => {
    if (typeof app === "object") {
      return {
        id: app._id?.toString() || app.id,
        name: app.name,
        slug: app.slug,
      };
    }
    return { id: app.toString(), name: "", slug: "" };
  });

  const productsUsed = (doc.productsUsed || []).map((p: any) => {
    if (typeof p === "object" && p.name) {
      return toProductDTO(p, p.category?.slug);
    }
    return p;
  });

  return {
    ...card,
    description: doc.description,
    photos: (doc.photos || []).map((ph: any) => ({
      url: ph.url,
      alt: ph.alt,
      caption: ph.caption,
    })),
    applications,
    productsUsed,
    beforeAfter: (doc.beforeAfter || []).map((ba: any) => ({
      title: ba.title,
      before: ba.before ? { url: ba.before.url, caption: ba.before.caption } : undefined,
      after: ba.after ? { url: ba.after.url, caption: ba.after.caption } : undefined,
    })),
    clientName: doc.showClientName ? doc.clientName : undefined,
    showClientName: !!doc.showClientName,
  };
}

/**
 * GET /api/projects
 * List projects with optional filtering by kind, application, or search
 */
export async function getProjects(req: Request, res: Response): Promise<void> {
  try {
    const { kind, application, featured, search, all } = req.query;

    const filter: Record<string, any> = {};

    if (all !== "true") {
      filter.isPublished = true;
    }

    if (kind && (kind === "supply" || kind === "repair")) {
      filter.kind = kind;
    }

    if (featured === "true") {
      filter.isFeatured = true;
    }

    if (application) {
      if (Types.ObjectId.isValid(application as string)) {
        filter.applications = new Types.ObjectId(application as string);
      } else {
        const foundApp = await Application.findOne({ slug: application as string }).lean();
        if (foundApp) {
          filter.applications = foundApp._id;
        }
      }
    }

    if (search && typeof search === "string" && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { title: regex },
        { scope: regex },
        { description: regex },
        { "location.area": regex },
        { "location.city": regex },
      ];
    }

    const rawProjects = await Project.find(filter)
      .populate("applications", "name slug")
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    const data = rawProjects.map(toProjectCardDTO);

    res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch projects" });
  }
}

/**
 * GET /api/projects/:slugOrId
 * Fetch full project case study details
 */
export async function getProjectBySlugOrId(req: Request, res: Response): Promise<void> {
  try {
    const identifier = String(req.params.slugOrId);
    let query: Record<string, any>;

    if (Types.ObjectId.isValid(identifier)) {
      query = { _id: new Types.ObjectId(identifier) };
    } else {
      query = {
        $or: [
          { slug: identifier },
          { title: new RegExp(`^${escapeRegex(identifier)}$`, "i") },
        ],
      };
    }

    const doc: any = await Project.findOne(query)
      .populate("applications", "name slug summary")
      .populate({
        path: "productsUsed",
        populate: [
          { path: "brand", select: "name displayName slug" },
          { path: "category", select: "name slug" },
        ],
      })
      .lean();

    if (!doc) {
      res.status(404).json({ success: false, message: `Project "${identifier}" not found` });
      return;
    }

    res.status(200).json({
      success: true,
      data: toProjectDTO(doc),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch project" });
  }
}

/**
 * POST /api/projects
 * Create project entry (admin)
 */
export async function createProject(req: Request, res: Response): Promise<void> {
  try {
    const data = req.body;
    if (!data.title) {
      res.status(400).json({ success: false, message: "Project title is required." });
      return;
    }

    const slug = data.slug || slugify(data.title);
    const existing = await Project.findOne({ slug });
    if (existing) {
      res.status(400).json({ success: false, message: `Project with slug "${slug}" already exists.` });
      return;
    }

    const project = new Project({
      ...data,
      slug,
    });

    await project.save();

    const populated: any = await Project.findById(project._id)
      .populate("applications", "name slug")
      .populate("productsUsed", "name code slug brandName")
      .lean();

    res.status(201).json({
      success: true,
      data: toProjectDTO(populated),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create project" });
  }
}

/**
 * PUT /api/projects/:id
 * Update project (admin)
 */
export async function updateProject(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid project ID." });
      return;
    }

    const updateData = { ...req.body };
    if (updateData.title && !updateData.slug) {
      updateData.slug = slugify(updateData.title);
    }

    const updated: any = await Project.findByIdAndUpdate(id, updateData, { new: true, runValidators: true })
      .populate("applications", "name slug")
      .populate("productsUsed", "name code slug brandName")
      .lean();

    if (!updated) {
      res.status(404).json({ success: false, message: "Project not found." });
      return;
    }

    res.status(200).json({
      success: true,
      data: toProjectDTO(updated),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update project" });
  }
}

/**
 * DELETE /api/projects/:id
 * Delete project (admin)
 */
export async function deleteProject(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid project ID." });
      return;
    }

    const deleted = await Project.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Project not found." });
      return;
    }

    res.status(200).json({ success: true, message: "Project deleted successfully." });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete project" });
  }
}
