export interface Link { label: string; href: string; icon?: string }
export interface Stop {
	/** Also the name of the thing in the model: see src/world/world.ts. */
	id: string;
	name: string;
	/** See src/components/Icon.astro. */
	icon: string;
	/** One sentence. The model says the rest. */
	about: string;
	links: Link[];
	/** What you can do to it, besides clicking the thing itself. */
	action?: string;
}

const repo = (name: string, label = "Source", icon = "github") => ({ label, icon, href: `https://github.com/corrreia/${name}` });

/** The tour, in the order you walk it. */
export const stops: Stop[] = [
	{ id: "opendata", name: "open-data.pt", icon: "opendata", about: "Portuguese public data, 700 datasets, one API.", links: [{ label: "open-data.pt", icon: "globe", href: "https://open-data.pt" }, repo("open-data.pt")] },
	{ id: "celeiro", name: "celeiro", icon: "celeiro", about: "Cloudflare Workers on your own machines. Kill one and nothing is lost.", links: [repo("celeiro"), { label: "Test results", icon: "check", href: "https://github.com/corrreia/celeiro/blob/HEAD/docs/results.md" }], action: "kill -9 a node" },
	{ id: "house", name: "Home automation", icon: "home", about: "The phone on the desk runs the house. Try it.", links: [{ label: "Garage door converter", icon: "github", href: "https://github.com/Koenkk/zigbee-herdsman-converters" }, { label: "Gate fix", icon: "github", href: "https://github.com/IceBotYT/nice-go" }] },
	{ id: "backup", name: "Backups to R2", icon: "upload", about: "I wrote this one, and it ships with Home Assistant.", links: [{ label: "Documentation", icon: "docs", href: "https://www.home-assistant.io/integrations/cloudflare_r2/" }], action: "Back up the house" },
	{ id: "rack", name: "The homelab", icon: "rack", about: "Proxmox, UniFi, and one command line for 22 services.", links: [repo("hl-cli", "hl-cli"), repo("homelab-agent", "homelab-agent", "agent"), repo("dev-mcp", "dev-mcp", "devmcp"), { label: "Fibre stick firmware", icon: "github", href: "https://github.com/AndreZiviani/odi-oss" }] },
	{ id: "csrs", name: "csrs", icon: "aim", about: "Counter-Strike 2 plugins in Rust. Save the file and it reloads mid-match.", links: [repo("csrs"), repo("SMCSCC", "For CS:GO")], action: "Save the plugin" },
	{ id: "speaker", name: "Speaker Mode", icon: "speaker", about: "Omarchy becomes a Bluetooth speaker for your phone.", links: [repo("omarchy-speaker-mode")], action: "Play something" },
	{ id: "gadgets", name: "Small inventions", icon: "display", about: "Old till displays, in a case I designed and printed.", links: [repo("omarchy-vfd", "Case and plugin")], action: "Next film" },
	{ id: "media", name: "media-poc", icon: "media", about: "A media server I’m writing in Rust. Films, series, music, live TV.", links: [], action: "Watch something" },
	{ id: "crm", name: "the-crm", icon: "crm", about: "A CRM where every customer gets their own database.", links: [repo("the-crm")], action: "Open a customer" },
];

/** What does not stand in the model. */
export const others: { label: string; about: string; links: Link[] }[] = [
	{ label: "Other people’s projects", about: "Small fixes, merged", links: [{ label: "Cloudflare OS", href: "https://github.com/cloudflare/cloudflare-os" }, { label: "nice-go", href: "https://github.com/IceBotYT/nice-go" }] },
	{ label: "workerd", about: "Still open", links: [{ label: "Retrying calls to Durable Objects", href: "https://github.com/cloudflare/workerd/pull/9069" }] },
	{ label: "work", about: "A company VPN, Windows and Linux in containers", links: [repo("work")] },
	{ label: "Coursework", about: "Computer science at Ciências, Lisbon", links: [repo("Tintolmarket", "Tintolmarket"), repo("democracia2", "democracia2"), repo("ProjetoCG", "Solar system"), repo("MagnaEats_pt2", "MagnaEats"), repo("SD", "File server"), repo("MigrantMatcher", "MigrantMatcher")] },
];

/** What a thing says when you walk up to it. The ones that are missing here keep quiet on purpose. */
export const cards: Record<string, [string, string]> = {
	printer: ["The 3D printer", "It’s printing the house."],
	north: ["The computer", "Fractal North. Wood, no RGB."],
	earphones: ["Earphones, going wireless", "Cheap wired ones, a small battery box, and a 2.4 GHz stick in the computer. Still building it."],
	omarchy: ["Omarchy", "Click the screen for the next theme."],
	diploma: ["Computer science", "Ciências, Lisbon."],
	orrery: ["Coursework", "A solar system, in OpenGL."],
	meo: ["MEO", "Where I do engineering."],
};

/** Models made by other people. */
export const models: { what: string; by: string; href: string; licence?: string }[] = [
	{ what: "Cybercab", by: "Grass Grass Grass", href: "https://sketchfab.com/3d-models/tesla-cybercab-3d-model-45c25fd8442b45129e47be2e66449ca3", licence: "https://creativecommons.org/licenses/by/4.0/" },
	{ what: "Model 3", by: "geyges", href: "https://sketchfab.com/3d-models/tesla-model-3-performance-2024-c123cf3df2e14561a80c9ef5d88e3076" },
	{ what: "Starship", by: "Clarence365", href: "https://sketchfab.com/3d-models/spacex-starship-block-3-6f6c6f88a3eb4b4d822fdca66733fbb2", licence: "https://creativecommons.org/licenses/by/4.0/" },
];
