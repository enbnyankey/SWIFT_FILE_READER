export const addNewSwiftConversion = async (req, res, pgConnection) => {
    try {
        // Aligning with the schema used by insertSwiftConversionIntoDb.js
        const {
            convertedFrom, convertedTo, originalFileName, convertedFileName, uniqueIdentifier,
            originalSwiftMessage, convertedSwiftMessage, conversionStatus, errorMessage,
            originalFilePath, destinationFilePath
        } = req.body;

        // Validate required fields - adjust this list based on your actual requirements for this endpoint
        const requiredFields = {
            convertedFrom, convertedTo, originalFileName, originalSwiftMessage,
            conversionStatus, originalFilePath, uniqueIdentifier
        };
        const missingFields = Object.entries(requiredFields)
            .filter(([, value]) => value === undefined || value === null || value === '')
            .map(([key]) => key);

        if (missingFields.length > 0) {
            return res.status(400).json({ errorMessage: `Missing required fields: ${missingFields.join(', ')}` });
        }

        // createdAt should ideally be set by the database (DEFAULT NOW()) or here.
        const createdAt = new Date();

        const query = `
            INSERT INTO TB_SWIFT_CONVERSIONS (
                CONVERTED_FROM, CONVERTED_TO, ORIGINAL_FILE_NAME, CONVERTED_FILE_NAME,
                UNIQUE_IDENTIFIER, ORIGINAL_SWIFT_MESSAGE, CONVERTED_SWIFT_MESSAGE,
                CONVERSION_STATUS, ERROR_MESSAGE, CREATED_AT, 
                ORIGINAL_FILE_PATH, DESTINATION_FILE_PATH
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING CONVERSION_ID;
        `;
        const values = [
            convertedFrom, convertedTo, originalFileName, convertedFileName, uniqueIdentifier,
            originalSwiftMessage, convertedSwiftMessage, conversionStatus, errorMessage, createdAt,
            originalFilePath, destinationFilePath
        ];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'New Swift conversion added successfully', conversionId: result.rows[0].conversion_id });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to add new Swift conversion' });
        }
    } catch (error) {
        console.error('Error adding new Swift conversion:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while adding new Swift conversion' });
    }
}

export const getAllSwiftConversions = async (req, res, pgConnection) => {
    try {
        const query = `
            SELECT * FROM TB_SWIFT_CONVERSIONS
        `;
        const result = await pgConnection.query(query);
        if (result.rowCount > 0) {
            return res.status(200).json({ swiftConversions: result.rows });
        } else {
            // Return 200 with an empty array or 404 with a message string
            return res.status(200).json({ swiftConversions: [] }); 
            // Alternatively, for 404:
            // return res.status(404).json({ errorMessage: 'No Swift conversions found' });
        }
    } catch (error) {
        console.error('Error fetching all Swift conversions:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching all Swift conversions' });
    }
}

export const getSwiftConversionByType = async (req, res, pgConnection) => {
    try {
        // Assuming you want to filter by the original message format (e.g., MT103, MT940)
        const { convertedFrom } = req.body; 
        if (!convertedFrom) {
            return res.status(400).json({ errorMessage: 'convertedFrom type is required' });
        }
        const query = `
            SELECT * FROM TB_SWIFT_CONVERSIONS WHERE CONVERTED_FROM = $1
        `;
        const values = [convertedFrom];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ swiftConversions: result.rows });
        } else {
            return res.status(404).json({ errorMessage: `No Swift conversions found for the specified type: ${convertedFrom}` });
        }
    } catch (error) {
        console.error('Error fetching Swift conversion by type:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching Swift conversion by type' });
    }
}

export const getSwiftConversionById = async (req, res, pgConnection) => {
    try {
        const { conversionID } = req.body;
        if (!conversionID) {
            return res.status(400).json({ errorMessage: 'Conversion ID is required' });
        }
        const query = `
            SELECT * FROM TB_SWIFT_CONVERSIONS WHERE CONVERSION_ID = $1
        `;
        const values = [conversionID];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ swiftConversions: result.rows });
        } else {
            return res.status(404).json({ errorMessage: `No Swift conversions found for the specified ID : ${conversionID}` });
        }
    } catch (error) {
        console.error('Error fetching Swift conversion by type:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching Swift conversion by ID' });
    }
}

export const getCountOfSwiftConversions = async (req, res, pgConnection) => {
    try {
        const query = `
            SELECT 
                COUNT(*) AS totalcount,
                COUNT(*) FILTER (WHERE DATE(CREATED_AT) = CURRENT_DATE) AS todaycount,
                COUNT(*) FILTER (WHERE CONVERSION_STATUS = 'success') AS successfulcount,
                COUNT(*) FILTER (WHERE CONVERSION_STATUS = 'failed') AS failedcount,
                COUNT(DISTINCT CONVERTED_FROM) AS convertedFromCount,
                COUNT(DISTINCT CONVERTED_TO) AS convertedToCount
            FROM TB_SWIFT_CONVERSIONS;
        `;

        const result = await pgConnection.query(query);
        
        // COUNT queries always return one row, even if counts are 0.
        const row = result.rows[0];
        const totalCount = parseInt(row.totalcount, 10);
        const successfulCount = parseInt(row.successfulcount, 10);
        const failedcount = parseInt(row.failedcount, 10);
        let successPercentage = 0;
        let failedPercentage = 0;

        if (totalCount > 0) {
            successPercentage = (successfulCount / totalCount) * 100;
            failedPercentage = (failedcount / totalCount) * 100;
        }

        return res.status(200).json({
            totalCount: totalCount,
            todayCount: parseInt(row.todaycount, 10),
            successfulCount: successfulCount,
            failedCount: failedcount,
            failedPercentage: `${failedPercentage.toFixed(2)}%`,
            successPercentage: `${successPercentage.toFixed(2)}%`,
            convertedFromCount: parseInt(row.convertedfromcount, 10), // Parse for consistency
            convertedToCount: parseInt(row.convertedtocount, 10),   // Parse for consistency
        });
    } catch (error) {
        console.error('Error fetching count of Swift conversions:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching count of Swift conversions' });
    }
};
    
export const updateSwiftConversion = async (req, res, pgConnection) => {
    try {
        const { conversionID } = req.body;
        if (!conversionID) {
            return res.status(400).json({ errorMessage: 'conversionID is required for an update.' });
        }

        // Fields that can be updated. Adjust as necessary.
        // It's generally not recommended to update original data or createdAt.
        const {
            convertedFrom, convertedTo, originalFileName, convertedFileName, uniqueIdentifier,
            originalSwiftMessage, convertedSwiftMessage, conversionStatus, errorMessage,
            originalFilePath, destinationFilePath, updatedBy 
        } = req.body;

        // Construct SET clause dynamically based on provided fields
        const updateFields = [];
        const values = [];
        let valueCount = 1;

        if (convertedFrom !== undefined) { updateFields.push(`CONVERTED_FROM = $${valueCount++}`); values.push(convertedFrom); }
        if (convertedTo !== undefined) { updateFields.push(`CONVERTED_TO = $${valueCount++}`); values.push(convertedTo); }
        if (originalFileName !== undefined) { updateFields.push(`ORIGINAL_FILE_NAME = $${valueCount++}`); values.push(originalFileName); }
        if (convertedFileName !== undefined) { updateFields.push(`CONVERTED_FILE_NAME = $${valueCount++}`); values.push(convertedFileName); }
        if (uniqueIdentifier !== undefined) { updateFields.push(`UNIQUE_IDENTIFIER = $${valueCount++}`); values.push(uniqueIdentifier); }
        if (originalSwiftMessage !== undefined) { updateFields.push(`ORIGINAL_SWIFT_MESSAGE = $${valueCount++}`); values.push(originalSwiftMessage); }
        if (convertedSwiftMessage !== undefined) { updateFields.push(`CONVERTED_SWIFT_MESSAGE = $${valueCount++}`); values.push(convertedSwiftMessage); }
        if (conversionStatus !== undefined) { updateFields.push(`CONVERSION_STATUS = $${valueCount++}`); values.push(conversionStatus); }
        if (errorMessage !== undefined) { updateFields.push(`ERROR_MESSAGE = $${valueCount++}`); values.push(errorMessage); }
        if (originalFilePath !== undefined) { updateFields.push(`ORIGINAL_FILE_PATH = $${valueCount++}`); values.push(originalFilePath); }
        if (destinationFilePath !== undefined) { updateFields.push(`DESTINATION_FILE_PATH = $${valueCount++}`); values.push(destinationFilePath); }
        if (updatedBy !== undefined) { updateFields.push(`UPDATED_BY = $${valueCount++}`); values.push(updatedBy); }
        
        if (updateFields.length === 0) {
            return res.status(400).json({ errorMessage: 'No fields provided to update.' });
        }

        updateFields.push(`UPDATED_AT = NOW()`); // Always update UPDATED_AT
        values.push(conversionID); // For the WHERE clause

        const query = `
            UPDATE TB_SWIFT_CONVERSIONS
            SET ${updateFields.join(', ')}
            WHERE CONVERSION_ID = $${valueCount}
            RETURNING CONVERSION_ID
        `;

        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'Swift conversion updated successfully', conversionId: result.rows[0].conversion_id });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to update Swift conversion' });
        }
    } catch (error) {
        console.error('Error updating Swift conversion by ID:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while updating Swift conversion' });
    }
}

export const deleteSwiftConversion = async (req, res, pgConnection) => {
    try {
        const { conversionID } = req.body;
        if (!conversionID) {
            return res.status(400).json({ errorMessage: 'Conversion ID is required' });
        }
        const query = `
            DELETE FROM TB_SWIFT_CONVERSIONS WHERE CONVERSION_ID = $1
        `;
        const values = [conversionID];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'Swift conversion deleted successfully' });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to delete Swift conversion' });
        }
    } catch (error) {
        console.error('Error deleting Swift conversion by ID:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while deleting Swift conversion' });
    }
}

export const getCountByType = async (req, res, pgConnectionConfig) => {
    try {
      const query = `
        SELECT converted_from, COUNT(*) AS count
        FROM tb_swift_conversions
        GROUP BY converted_from;
      `;
  
      const result = await pgConnectionConfig.query(query);
  
      if (result.rowCount > 0) {
        const counts = {};
  
        result.rows.forEach(row => {
          counts[`${row.converted_from}`] = parseInt(row.count);
        });
  
        return res.status(200).json(counts);
      } else {
        return res.status(404).json({ errorMessage: "No Swift Conversion found" });
      }
    } catch (error) {
      console.error("Unexpected server error:", error);
      return res.status(500).json({
        errorMessage: "Encountered an error while fetching type counts",
      });
    }
  };
  
  export const getConversionStats = async (req, res, pgConnectionConfig) => {
    try {
      const query = `
        WITH hourly_blocks AS (
  SELECT 
    generate_series(
      DATE_TRUNC('hour', NOW()),
      NOW(),
      INTERVAL '10 minutes'
    ) AS time_block
),
hourly AS (
  SELECT 
    TO_CHAR(tb.time_block, 'HH24:MI') || ' - ' || 
    TO_CHAR(tb.time_block + INTERVAL '10 minutes', 'HH24:MI') AS time_block_range,
    COALESCE(COUNT(sc.created_at), 0) AS conversion_count,
    'hourly' AS source
  FROM 
    hourly_blocks tb
  LEFT JOIN 
    tb_swift_conversions sc
    ON sc.created_at >= tb.time_block 
    AND sc.created_at < tb.time_block + INTERVAL '10 minutes'
  GROUP BY 
    tb.time_block
),

-- Daily (3-hour intervals from 00:00 today)
daily_blocks AS (
  SELECT 
    generate_series(
      DATE_TRUNC('day', NOW()),
      NOW(),
      INTERVAL '3 hours'
    ) AS time_block
),
daily AS (
  SELECT 
    TO_CHAR(tb.time_block, 'FMDay, Mon DD HH24:MI') || ' - ' ||
    TO_CHAR(tb.time_block + INTERVAL '3 hour', 'HH24:MI') AS time_block_range,
    COALESCE(COUNT(sc.created_at), 0) AS conversion_count,
    'daily' AS source
  FROM 
    daily_blocks tb
  LEFT JOIN 
    tb_swift_conversions sc 
    ON sc.created_at >= tb.time_block
    AND sc.created_at < tb.time_block + INTERVAL '3 hour'
  GROUP BY 
    tb.time_block
),

-- Weekly (each day from last Sunday to now)
weekly AS (
  SELECT 
    TO_CHAR(DATE_TRUNC('day', created_at), 'FMDay, Mon DD') AS time_block_range,
    COUNT(*) AS conversion_count,
    'weekly' AS source
  FROM 
    tb_swift_conversions
  WHERE 
    created_at >= (DATE_TRUNC('day', NOW()) - INTERVAL '1 day' * EXTRACT(DOW FROM NOW()))
    AND created_at <= NOW()
  GROUP BY 
    DATE_TRUNC('day', created_at)
)

-- Final UNION of all blocks
SELECT * FROM hourly
UNION ALL
SELECT * FROM daily
UNION ALL
SELECT * FROM weekly
ORDER BY time_block_range;
      `;
      function formatAndFillConversionData(rows) {
        const now = new Date();
        const data = {
            "1h": [],
            "Day": [],
            "Week": []
        };
    
        const hourlyMap = new Map();
        const dailyMap = new Map();
        const weeklyMap = new Map();
    
        // Load actual data into maps
        rows.forEach(row => {
            const { time_block_range, conversion_count, source } = row;
            const count = parseInt(conversion_count, 10);
            if (source === "hourly") hourlyMap.set(time_block_range, count);
            if (source === "daily") dailyMap.set(time_block_range, count);
            if (source === "weekly") weeklyMap.set(time_block_range?.split(",")[0]?.slice(0 , 3), count);
        });
    
        // --- Hourly (10-minute blocks for current hour)
        const startHour = new Date(now);
        startHour.setMinutes(0, 0, 0);
    
        for (let i = 0; i < 6; i++) {
            const blockStart = new Date(startHour.getTime() + i * 10 * 60 * 1000);
            const blockEnd = new Date(blockStart.getTime() + 10 * 60 * 1000);
            const label = formatTimeRange(blockStart, blockEnd);
            const isElapsed = blockEnd <= now;
            data["1h"].push({ x: label, views: isElapsed ? (hourlyMap.get(label) ?? 0) : null });
        }
    
        // --- Daily (3-hour blocks from midnight)
        const dayStart = new Date(now);
        dayStart.setHours(0, 0, 0, 0);
    
        for (let i = 0; i < 8; i++) {
            const blockStart = new Date(dayStart.getTime() + i * 3 * 60 * 60 * 1000);
            const blockEnd = new Date(blockStart.getTime() + 3 * 60 * 60 * 1000);
            const label = formatDayRange(blockStart, blockEnd);
            const isElapsed = blockEnd <= now;
            data["Day"].push({ x: label, views: isElapsed ? (dailyMap.get(label) ?? 0) : null });
        }
    
        // --- Weekly (Sun to Sat)
        const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const todayIndex = now.getDay(); // 0 (Sun) to 6 (Sat)
    
        // Loop through each day of the week and fetch the conversion data
        weekDays.forEach((day, i) => {
            const label = day;  // Label is the day name like "Sun", "Mon", etc.
            const isElapsed = i <= todayIndex;  // Check if the day is today or in the past
            const views = weeklyMap.has(label) ? weeklyMap.get(label) : null;

    // console.log({weeklyMap })
            // Push the weekly data, ensuring past days have their data and future days have null
            data["Week"].push({ x: label, views: isElapsed ? views : null });
        });
    
        return data;
    
        // Helpers
        function formatTimeRange(start, end) {
            return start.toTimeString().slice(0, 5) + " - " + end.toTimeString().slice(0, 5);
        }
    
        function formatDayRange(start, end) {
            const options = { weekday: 'long', month: 'short', day: '2-digit' };
            const prefix = start.toLocaleDateString('en-US', options);
            return `${prefix} ${start.toTimeString().slice(0, 5)} - ${end.toTimeString().slice(0, 5)}`;
        }
    }
    
    
    
      
      
      const result = await pgConnectionConfig.query(query);
  
      return res.status(200).json(
        formatAndFillConversionData(result.rows) 
      );
    } catch (error) {
      console.error("Error fetching conversion stats:", error);
      return res.status(500).json({ errorMessage: "Failed to fetch conversion stats" });
    }
  };