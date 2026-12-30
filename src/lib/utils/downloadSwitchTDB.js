import AdmZip from 'adm-zip';
import xml2js from 'xml2js';
import path from 'node:path';
import { saveFile } from '@/lib/utils/fileUtils';
import { DATA } from '@/lib/constants/filePaths';

export async function downloadSwitchTDB() {
    const response = await fetch('https://www.gametdb.com/switchtdb.zip', {
        signal: AbortSignal.timeout(60_000),
    });

    if (!response.ok) {
        throw new Error(`Failed downloading switchtdb.zip: ${response.status}`);
    }

    // Step 2: Unzip only the database, and nothing to the disk
    const zip = new AdmZip(Buffer.from(await response.arrayBuffer()));
    const xmlData = zip.readFile('switchtdb.xml');
    if (!xmlData) {
        throw new Error('There is no switchtdb.xml in switchtdb.zip');
    }

    // Step 3: Read and modify the XML
    const jsonData = await xml2js.parseStringPromise(xmlData, { explicitArray: false });

    // Step 4: Save the modified XML
    const builder = new xml2js.Builder();
    const modifiedXml = builder.buildObject(jsonData);
    await saveFile(path.resolve(DATA.IDS, 'switchtdb.xml'), modifiedXml);

    // Step 5: Create switchtdb.json
    const gameData = jsonData.datafile.game;
    const gameMap = {};

    gameData.forEach((game) => {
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

    await saveFile(
        path.resolve(DATA.IDS, 'switchtdb.json'),
        JSON.stringify(sortedGameMap, null, 2)
    );

    return null;
}
