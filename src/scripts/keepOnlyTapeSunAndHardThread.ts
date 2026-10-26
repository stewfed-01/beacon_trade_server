import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { Brand } from "../models/Brand";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("Missing MONGODB_URI");
    process.exit(1);
  }

  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected.");

  // Delete all brands except tapesun and hardthread
  const delRes = await Brand.deleteMany({
    slug: { $nin: ["tapesun", "hardthread"] },
  });
  console.log(`Deleted ${delRes.deletedCount} brands.`);

  // Update TapeSun
  await Brand.updateOne(
    { slug: "tapesun" },
    {
      $set: {
        displayName: "TapeSun",
        description:
          "High-performance architectural and industrial bonding tapes, VHB CWT acrylic foam tapes, structural glazing spacer tapes, and clean-line masking tapes.",
        isActive: true,
        showOnSite: true,
      },
    }
  );

  // Update HardThread
  await Brand.updateOne(
    { slug: "hardthread" },
    {
      $set: {
        displayName: "HardThread",
        description:
          "Precision architectural fastening systems, SS304 and nickel-coated self-drilling screws, anchor fasteners, and structural hardware.",
        isActive: true,
        showOnSite: true,
      },
    }
  );

  const remaining = await Brand.find({}).lean();
  console.log(
    "Remaining brands in DB:",
    remaining.map((b) => ({
      id: b._id.toString(),
      name: b.name,
      displayName: b.displayName,
      slug: b.slug,
      showOnSite: b.showOnSite,
      isActive: b.isActive,
    }))
  );

  await mongoose.disconnect();
  console.log("Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
