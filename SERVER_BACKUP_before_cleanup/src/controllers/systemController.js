export const getSystemStatus = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`
      SELECT 
        MAX(created_at) as lastConfigCheck,
        COUNT(DISTINCT printer_id) as printerCount
      FROM tb_printers
    `);

    const data = result.rows[0] || {
      lastConfigCheck: new Date().toLocaleString(),
      printerCount: 0
    };

    // Determine if system is active based on printer count
    const isActive = parseInt(data.printerCount) > 0;

    return res.status(200).json({
      lastConfigCheck: data.lastConfigCheck ? new Date(data.lastConfigCheck).toLocaleString("en-US", { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) : "Never",
      systemStatus: isActive ? "All services active" : "No printers configured",
      collaboratorCount: 0,
      isActive: isActive
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};
