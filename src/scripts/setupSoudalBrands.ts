import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { Brand } from "../models/Brand";

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("No MONGODB_URI");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  // 1. Update McCoy Soudal brand
  let mccoySoudal = await Brand.findOne({ slug: "mccoy-soudal" });
  if (mccoySoudal) {
    mccoySoudal.name = "McCoy Soudal";
    mccoySoudal.displayName = "McCoy Soudal";
    mccoySoudal.aliases = ["McCoy Soudal Fix All"]; // remove "Soudal" from aliases
    mccoySoudal.description = "Joint-venture silicone sealants, hybrid polymers and high-performance adhesives.";
    mccoySoudal.website = "https://www.mccoysoudal.com";
    mccoySoudal.logo = { url: "/mccoy_soudal.png" };
    mccoySoudal.dealerProof = { status: "verified" };
    mccoySoudal.showOnSite = true;
    mccoySoudal.sortOrder = 4;
    mccoySoudal.isActive = true;
    await mccoySoudal.save();
    console.log("✅ Updated McCoy Soudal brand record with /mccoy_soudal.png and removed Soudal alias.");
  } else {
    mccoySoudal = new Brand({
      name: "McCoy Soudal",
      displayName: "McCoy Soudal",
      slug: "mccoy-soudal",
      aliases: ["McCoy Soudal Fix All"],
      description: "Joint-venture silicone sealants, hybrid polymers and high-performance adhesives.",
      website: "https://www.mccoysoudal.com",
      logo: { url: "/mccoy_soudal.png" },
      dealerProof: { status: "verified" },
      showOnSite: true,
      sortOrder: 4,
      isActive: true,
    });
    await mccoySoudal.save();
    console.log("✅ Created McCoy Soudal brand record with /mccoy_soudal.png.");
  }

  // 2. Add or update separate Soudal brand
  let soudal = await Brand.findOne({ slug: "soudal" });
  if (soudal) {
    soudal.name = "Soudal";
    soudal.displayName = "Soudal";
    soudal.aliases = ["Soudal India", "Soudaflex"];
    soudal.description = "Global Belgian manufacturer of silicone sealants, polyurethane foams, adhesives and construction chemicals.";
    soudal.website = "https://www.soudal.com";
    soudal.logo = { url: "/soudal.png" };
    soudal.dealerProof = { status: "verified" };
    soudal.showOnSite = true;
    soudal.sortOrder = 5;
    soudal.isActive = true;
    await soudal.save();
    console.log("✅ Updated separate Soudal brand record with /soudal.png.");
  } else {
    soudal = new Brand({
      name: "Soudal",
      displayName: "Soudal",
      slug: "soudal",
      aliases: ["Soudal India", "Soudaflex"],
      description: "Global Belgian manufacturer of silicone sealants, polyurethane foams, adhesives and construction chemicals.",
      website: "https://www.soudal.com",
      logo: { url: "/soudal.png" },
      dealerProof: { status: "verified" },
      showOnSite: true,
      sortOrder: 5,
      isActive: true,
    });
    await soudal.save();
    console.log("✅ Created separate Soudal brand record with /soudal.png.");
  }

  // Also check McCoy brand (architectural hardware)
  let mccoy = await Brand.findOne({ slug: "mccoy" });
  if (mccoy) {
    mccoy.displayName = "McCoy";
    mccoy.logo = { url: "/mccoy_soudal.png" };
    mccoy.dealerProof = { status: "verified" };
    mccoy.showOnSite = true;
    await mccoy.save();
    console.log("✅ Updated McCoy hardware brand.");
  }

  const allRelevant = await Brand.find({
    slug: { $in: ["mccoy-soudal", "soudal", "mccoy"] },
  }).lean();
  console.log("\nBrands in DB:", JSON.stringify(allRelevant, null, 2));

  await mongoose.disconnect();
  console.log("Finished.");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
