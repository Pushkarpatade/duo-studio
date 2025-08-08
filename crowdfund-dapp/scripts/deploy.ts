import { ethers } from "hardhat";

async function main() {
  const CrowdFund = await ethers.getContractFactory("CrowdFund");
  const crowdFund = await CrowdFund.deploy();
  await crowdFund.waitForDeployment();

  console.log("CrowdFund deployed to:", await crowdFund.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});