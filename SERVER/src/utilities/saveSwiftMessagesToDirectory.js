import fs from 'fs';
import path from 'path';

const pad = (num) => num.toString().padStart(2, '0');

export const saveSwiftMessageToDirectory = (messageContent, dirPath, outputType) => {
    try {
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }

        // Determine file extension based on outputType
        const isMtOutput = outputType && outputType.startsWith('MT');
        const extension = isMtOutput ? '.txt' : '.xml';

        const now = new Date();
        const year = now.getFullYear();
        const month = pad(now.getMonth() + 1);
        const day = pad(now.getDate());
        const hours = pad(now.getHours());
        const minutes = pad(now.getMinutes());
        const seconds = pad(now.getSeconds());
        const milliseconds = now.getMilliseconds().toString().padStart(3, '0');
        const timestamp = `${year}-${month}-${day}_${hours}-${minutes}-${seconds}-${milliseconds}`;

        // Construct the file name using the desired format
        const fileName = `${outputType || 'UnknownType'}_${timestamp}${extension}`;
        const filePath = path.join(dirPath, fileName);

        // Write the message content to the file
        fs.writeFileSync(filePath, messageContent, 'utf-8');
        return filePath;
    } catch (error) {
        console.error(`Error generating ${outputType || 'message'} file:`, error.message);
        return null;
    }
};
