import AdmZip from 'adm-zip';
import xml2js from 'xml2js';
import fs from 'fs-extra';
import path from 'node:path';
import { saveFile } from '@/lib/utils/fileUtils';
import { DATA } from '@/lib/constants/filePaths';

export async function downloadSwitchTDB() {
    const response = await fetch('https://www.gametdb.com/switchtdb.zip');

    if (response.status !== 200) {
        return Promise.reject();
    }

    await saveFile(
        path.resolve(DATA.IDS, 'switchtdb.zip'),
        Buffer.from(await response.arrayBuffer())
    );

    // Step 2: Safely extract switchtdb.xml from switchtdb.zip
    const zipPath = path.resolve(DATA.IDS, 'switchtdb.zip');
    const xmlPath = path.resolve(DATA.IDS, 'switchtdb.xml');
    const zip = new AdmZip(zipPath);
    const xmlEntry = zip
        .getEntries()
        .find((entry) => !entry.isDirectory && path.basename(entry.entryName) === 'switchtdb.xml');
    if (!xmlEntry) {
        await fs.remove(zipPath);
        throw new Error('switchtdb.xml not found in downloaded archive');
    }
    await fs.writeFile(xmlPath, xmlEntry.getData());

    await fs.remove(zipPath);

    // Step 3: Read and modify the XML
    const xmlData = await fs.readFile(xmlPath);
    const jsonData = await xml2js.parseStringPromise(xmlData, { explicitArray: false });

    // Step 4: Save the modified XML
    const builder = new xml2js.Builder();
    const modifiedXml = builder.buildObject(jsonData);
    await fs.writeFile(xmlPath, modifiedXml);

    // Step 5: Create switchtdb.json
    const rawGames = jsonData?.datafile?.game;
    const gameData = Array.isArray(rawGames) ? rawGames : rawGames ? [rawGames] : [];
    const gameMap = {};

    gameData.forEach((game) => {
        if (!game?.$?.name || !game.id) {
            return;
        }
        const name = game.$.name.split(/ \(/)[0];
        const { id } = game;
        if (!gameMap[name]) {
            gameMap[name] = [];
        }
        gameMap[name].push(id);
    });

    // Step 6: Sort the keys alphabetically
    const sortedGameMap = {};
    Object.keys(gameMap)
        .sort()
        .forEach((key) => {
            sortedGameMap[key] = gameMap[key];
        });

    await fs.writeFile(
        path.resolve(DATA.IDS, 'switchtdb.json'),
        JSON.stringify(sortedGameMap, null, 2)
    );

    return null;
}
