import fs from "fs";
import path from "path";
import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { Product } from "../models/Product";
import { uploadBufferToCloudinary } from "../libs/cloudinary";
import { slugify } from "../models/_shared/common";

const MAPPING_FILE = path.resolve(__dirname, "../../../extracted_product_images/mapping.json");

interface MappingItem {
  code: string;
  name: string;
  brand: string;
  status: string;
  matched: boolean;
  score: number;
  brochure_heading: string | null;
  image_filename: string | null;
  image_size_bytes: number | null;
  image_path: string | null;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("❌ Missing MONGODB_URI in environment");
    process.exit(1);
  }

  if (!fs.existsSync(MAPPING_FILE)) {
    console.error(`❌ Mapping file not found: ${MAPPING_FILE}`);
    process.exit(1);
  }

  console.log("Connecting to MongoDB Atlas...");
  await mongoose.connect(uri);
  console.log("✅ Connected to MongoDB Atlas.");

  const mappingData: MappingItem[] = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
  const matchedItems = mappingData.filter((item) => item.matched && item.image_path);

  console.log(`\n📋 Loaded ${matchedItems.length} matched products ready for Cloudinary upload.\n`);

  let successCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < matchedItems.length; i++) {
    const item = matchedItems[i];
    const progress = `[${i + 1}/${matchedItems.length}]`;

    if (!item.image_path || !fs.existsSync(item.image_path)) {
      console.warn(`⚠️ ${progress} File not found for SKU ${item.code}: ${item.image_path}`);
      failedCount++;
      continue;
    }

    try {
      console.log(`📤 ${progress} Uploading ${item.code} (${item.image_filename})...`);
      const fileBuffer = fs.readFileSync(item.image_path);
      const ext = path.extname(item.image_path).toLowerCase();
      const mimeType = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";

      const uploadResult = await uploadBufferToCloudinary(
        fileBuffer,
        item.image_filename || `product_${item.code}.png`,
        mimeType,
        {
          category: "products",
          folder: "beacon-trade/products",
          customFilename: `prod_${slugify(item.code)}`,
          tags: ["product_catalog", item.code, slugify(item.brand)],
        }
      );

      // Update product in MongoDB
      const updateRes = await Product.updateOne(
        { code: item.code },
        {
          $set: {
            images: [
              {
                url: uploadResult.secure_url,
                key: uploadResult.public_id,
                alt: item.name,
                width: uploadResult.width,
                height: uploadResult.height,
                mimeType: mimeType,
                sizeBytes: uploadResult.bytes || item.image_size_bytes || undefined,
              },
            ],
            imageUrl: uploadResult.secure_url,
          },
        }
      );

      if (updateRes.matchedCount > 0) {
        console.log(`   ✅ SKU ${item.code} updated in DB: ${uploadResult.secure_url}`);
        successCount++;
      } else {
        console.warn(`   ⚠️ SKU ${item.code} not found in MongoDB Product collection.`);
        skippedCount++;
      }
    } catch (err: any) {
      console.error(`   ❌ Failed to process SKU ${item.code}:`, err.message || err);
      failedCount++;
    }
  }

  console.log("\n==========================================");
  console.log(`🎉 Cloudinary Seeding Complete!`);
  console.log(`   ✅ Successfully updated: ${successCount} products`);
  console.log(`   ⚠️ Skipped / not in DB:  ${skippedCount} products`);
  console.log(`   ❌ Failed:               ${failedCount} products`);
  console.log("==========================================\n");

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
