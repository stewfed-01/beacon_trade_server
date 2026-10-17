import fs from "fs";
import path from "path";
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { Brand } from "../models/Brand";
import { uploadBufferToCloudinary } from "../libs/cloudinary";

const PUBLIC_DIR = path.resolve(__dirname, "../../../beacon-trade-client/public");

const BRAND_FILE_MAPPINGS = [
  {
    name: "3M",
    displayName: "3M",
    slug: "3m",
    fileName: "threeM.png",
    mimeType: "image/png",
    aliases: ["3M India", "3M Tape"],
    description: "Global manufacturer of high-strength VHB structural glazing tapes, specialty adhesives and safety solutions.",
  },
  {
    name: "Dow",
    displayName: "DOWSIL™",
    slug: "dow",
    fileName: "dow.png",
    mimeType: "image/png",
    aliases: ["Dow Corning", "Dowsil", "Dow Chemicals"],
    description: "Industry-leading silicone structural glazing sealants, weatherproofing and insulating glass solutions.",
  },
  {
    name: "Boss",
    displayName: "Boss",
    slug: "boss",
    fileName: "boss.png",
    mimeType: "image/png",
    aliases: ["Boss Sealants", "Boss Products"],
    description: "Specialized HVAC duct sealants, high-temperature silicone sealants, and construction adhesives.",
  },
  {
    name: "McCoy Soudal",
    displayName: "McCoy Soudal",
    slug: "mccoy-soudal",
    fileName: "mccoy_soudal.png",
    mimeType: "image/png",
    aliases: ["McCoy Soudal Fix All", "McCoy"],
    description: "Joint-venture silicone sealants, hybrid polymers, polyurethane foams, and high-performance adhesives.",
  },
  {
    name: "Soudal",
    displayName: "Soudal",
    slug: "soudal",
    fileName: "soudal.png",
    mimeType: "image/png",
    aliases: ["Soudal India", "Soudaflex"],
    description: "Global Belgian manufacturer of silicone sealants, polyurethane foams, adhesives, and construction chemicals.",
  },
  {
    name: "Enox",
    displayName: "Enox",
    slug: "enox",
    fileName: "enox.png",
    mimeType: "image/png",
    aliases: ["Enox Hardware", "Enox Glass Fittings"],
    description: "Premium architectural hardware, patch fittings, sliding systems, and glass door mechanisms.",
  },
  {
    name: "Hilti",
    displayName: "Hilti",
    slug: "hilti",
    fileName: "hiltilogo.svg",
    mimeType: "image/svg+xml",
    aliases: ["Hilti India", "Hilti Anchors"],
    description: "World-class structural anchoring, direct fastening, firestop systems, and specialized drilling solutions.",
  },
  {
    name: "Fischer",
    displayName: "Fischer",
    slug: "fischer",
    fileName: "fisher.png",
    mimeType: "image/png",
    aliases: ["Fisher", "Fischer Fixing Systems"],
    description: "German-engineered mechanical fixings, chemical anchor resins, and heavy-duty façade anchors.",
  },
  {
    name: "Alstrong",
    displayName: "Alstrong",
    slug: "alstrong",
    fileName: "alstrong.png",
    mimeType: "image/png",
    aliases: ["Alstrong ACP", "Alstrong Panels"],
    description: "High-grade aluminum composite panels (ACP), partition sheets, and architectural cladding systems.",
  },
  {
    name: "Timex",
    displayName: "Timex Bond",
    slug: "timex",
    fileName: "timexbond.png",
    mimeType: "image/png",
    aliases: ["Timex Bond", "Timex ACP", "Timex Metals"],
    description: "Pioneering aluminum composite panels and fire-retardant exterior building cladding solutions.",
  },
];

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("❌ Missing MONGODB_URI in environment");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("✅ Connected to MongoDB.");

  const results: Record<string, string> = {};

  for (const item of BRAND_FILE_MAPPINGS) {
    const filePath = path.join(PUBLIC_DIR, item.fileName);
    if (!fs.existsSync(filePath)) {
      console.warn(`⚠️ Warning: Local file not found: ${filePath}`);
      continue;
    }

    console.log(`\n📤 Uploading ${item.name} (${item.fileName}) to Cloudinary...`);
    const fileBuffer = fs.readFileSync(filePath);

    try {
      const uploadResult = await uploadBufferToCloudinary(
        fileBuffer,
        item.fileName,
        item.mimeType,
        {
          category: "brands",
          folder: "beacon-trade/brands",
          customFilename: `brand_${item.slug}`,
          tags: ["brand_logo", item.slug],
        }
      );

      console.log(`✅ Uploaded to Cloudinary: ${uploadResult.secure_url}`);
      results[item.slug] = uploadResult.secure_url;

      // Find or create Brand in MongoDB
      let brandDoc = await Brand.findOne({
        $or: [
          { slug: item.slug },
          { name: { $regex: new RegExp(`^${item.name}$`, "i") } },
          { displayName: { $regex: new RegExp(`^${item.displayName}$`, "i") } },
        ],
      });

      if (!brandDoc) {
        brandDoc = new Brand({
          name: item.name,
          displayName: item.displayName,
          slug: item.slug,
          aliases: item.aliases,
          description: item.description,
          dealerProof: { status: "verified" },
          showOnSite: true,
          isActive: true,
        });
      }

      brandDoc.logo = uploadResult.mediaAsset;
      brandDoc.dealerProof = { ...brandDoc.dealerProof, status: "verified" };
      brandDoc.showOnSite = true;
      if (!brandDoc.description && item.description) {
        brandDoc.description = item.description;
      }
      if (!brandDoc.aliases || brandDoc.aliases.length === 0) {
        brandDoc.aliases = item.aliases;
      }

      await brandDoc.save();
      console.log(`💾 Updated Brand document "${brandDoc.displayName}" (id: ${brandDoc._id}) with Cloudinary logo.`);
    } catch (err: any) {
      console.error(`❌ Failed to upload/update brand ${item.name}:`, err.message || err);
    }
  }

  console.log("\n=================================");
  console.log("🎉 ALL BRAND LOGOS SYNCED TO CLOUDINARY:");
  console.log(JSON.stringify(results, null, 2));
  console.log("=================================\n");

  await mongoose.disconnect();
  console.log("Disconnected from MongoDB. Done.");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
