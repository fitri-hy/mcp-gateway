import fs from "fs";
import path from "path";

const configPath = path.join(__dirname,"../config/backends.json");
if(fs.existsSync(configPath)){
  const data = JSON.parse(fs.readFileSync(configPath,"utf-8"));
  console.table(data);
} else {
  console.log("No backend config found.");
}
