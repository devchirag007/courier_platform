import { UrbaneBoltClient } from "./urbanebolt.client.js";

const urbaneboltClient = new UrbaneBoltClient("https://uat.urbanebolt.in", "info@urbanebolt.com", "EKIcygsLVV5RCtPZ");

const token = await urbaneboltClient.getToken()

console.log(token)
