// Fungsi server Vercel: mengambil data publik dari API Roblox.
async function getJson(url, options) {
  const r = await fetch(url, options);
  if (!r.ok) {
    const e = new Error("HTTP " + r.status);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

module.exports = async (req, res) => {
  const u = String(req.query.u || "").trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(u)) {
    return res.status(400).json({ error: "Username harus 3-20 karakter: huruf, angka, atau _" });
  }
  try {
    const cari = await getJson("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [u], excludeBannedUsers: false }),
    });
    const id = cari.data && cari.data[0] && cari.data[0].id;
    if (!id) return res.status(404).json({ error: "Akun tidak ditemukan" });

    const opsional = (url) => getJson(url).catch(() => null);
    const teman = "https://friends.roblox.com/v1/users/" + id;
    const [info, avatar, friends, followers, followings] = await Promise.all([
      getJson("https://users.roblox.com/v1/users/" + id),
      opsional("https://thumbnails.roblox.com/v1/users/avatar?userIds=" + id + "&size=420x420&format=Png"),
      opsional(teman + "/friends/count"),
      opsional(teman + "/followers/count"),
      opsional(teman + "/followings/count"),
    ]);

    res.setHeader("Cache-Control", "s-maxage=60");
    res.status(200).json({
      id,
      name: info.name,
      displayName: info.displayName,
      description: info.description,
      created: info.created,
      isBanned: info.isBanned,
      verified: info.hasVerifiedBadge,
      avatar: avatar?.data?.[0]?.imageUrl || null,
      friends: friends?.count ?? null,
      followers: followers?.count ?? null,
      followings: followings?.count ?? null,
    });
  } catch (e) {
    const pesan = e.status === 429
      ? "Terlalu banyak permintaan, coba lagi sebentar"
      : "Gagal mengambil data dari Roblox";
    res.status(502).json({ error: pesan });
  }
};
