export default function handler(req, res) {
  const teamId = String(process.env.APPLE_TEAM_ID || "").trim();
  const bundleId = "app.haulsmart.ios";
  const appID = teamId ? `${teamId}.${bundleId}` : bundleId;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.status(200).json({
    applinks: {
      apps: [],
      details: [
        {
          appID,
          paths: ["/login*", "/register*", "/exchange*", "/delete-account*", "/auth*"],
        },
      ],
    },
    webcredentials: {
      apps: teamId ? [`${teamId}.${bundleId}`] : [],
    },
  });
}
