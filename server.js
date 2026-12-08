const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const MAX_MANA = 100;
const START_MANA = 30;

const LEADERBOARD_FILE = path.join(__dirname, "leaderboard.json");
const LEADERBOARD_SIZE = 10;
const MAX_NAME_LENGTH = 24;

const BUILDS_FILE = path.join(__dirname, "builds.json");
// How many builds are kept for each round (the oldest ones are dropped)
const MAX_BUILDS_PER_ROUND = 100;

let leaderboard = loadLeaderboard();

// Builds of previous players, grouped by round: { "1": [{ name, build, savedAt }], ... }
let buildDatabase = loadBuilds();

const currentGames = new Map();

function loadBuilds() {
    try {
        const data = JSON.parse(fs.readFileSync(BUILDS_FILE, "utf8"));
        return data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch (error) {
        return {};
    }
}

function saveBuilds() {
    try {
        fs.writeFileSync(BUILDS_FILE, JSON.stringify(buildDatabase, null, 2));
    } catch (error) {
        console.error("Could not save builds:", error);
    }
}

// Stores the player's build so other players can fight against it in the same round
function recordBuild(heroName, round, buildIds) {
    if (typeof heroName !== "string" || !heroName.trim()) return;
    if (!Number.isInteger(round) || round < 1) return;
    if (buildIds.length === 0) return;

    const name = heroName.trim().slice(0, MAX_NAME_LENGTH);
    const key = String(round);

    if (!Array.isArray(buildDatabase[key])) {
        buildDatabase[key] = [];
    }

    const roundBuilds = buildDatabase[key];
    roundBuilds.push({ name: name, build: buildIds, savedAt: new Date().toISOString() });

    if (roundBuilds.length > MAX_BUILDS_PER_ROUND) {
        roundBuilds.splice(0, roundBuilds.length - MAX_BUILDS_PER_ROUND);
    }

    saveBuilds();
}

// Picks a random build of another player from the same round, or null if there is none
function getRandomStoredBuild(heroName, round) {
    const name = typeof heroName === "string" ? heroName.trim().slice(0, MAX_NAME_LENGTH) : "";
    const roundBuilds = buildDatabase[String(round)];

    if (!Array.isArray(roundBuilds)) return null;

    const candidates = roundBuilds.filter(entry =>
        entry &&
        typeof entry.name === "string" &&
        entry.name !== name &&
        Array.isArray(entry.build) &&
        entry.build.length > 0
    );

    if (candidates.length === 0) return null;

    return candidates[Math.floor(Math.random() * candidates.length)];
}

function loadLeaderboard() {
    try {
        const data = JSON.parse(fs.readFileSync(LEADERBOARD_FILE, "utf8"));
        return Array.isArray(data) ? data : [];
    } catch (error) {
        return [];
    }
}

function saveLeaderboard() {
    try {
        fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboard, null, 2));
    } catch (error) {
        console.error("Could not save leaderboard:", error);
    }
}

function recordResult(heroName, round, won) {
    if (typeof heroName !== "string" || !heroName.trim()) return;
    if (!Number.isInteger(round)) return;

    const name = heroName.trim().slice(0, MAX_NAME_LENGTH);

    if (round === 1 || !currentGames.has(name)) {
        currentGames.set(name, new Map());
    }

    const game = currentGames.get(name);
    game.set(round, won);

    let wins = 0;
    for (const roundWon of game.values()) {
        if (roundWon) wins++;
    }

    let entry = leaderboard.find(e => e.name === name);
    let changed = false;

    if (!entry) {
        entry = { name: name, wins: 0 };
        leaderboard.push(entry);
        changed = true;
    }

    if (wins > entry.wins) {
        entry.wins = wins;
        changed = true;
    }

    if (changed) saveLeaderboard();
}

// Static item data
const items = [
    {
        id: "sword",
        name: "Iron Sword",
        image: "items/sword.png",
        description: "A basic weapon.",
        timer: 0,
        cooldown: 10,
        onUse: function (player, enemy) {
            enemy.attack(10);
        }
    },
    {
        id: "shield",
        name: "Wooden Shield",
        image: "items/shield.png",
        description: "A basic defense item.",
        timer: 0,
        cooldown: 5,
        onUse: function (player, enemy) {
            return false
        }
    },
    {
        id: "potion",
        name: "Health Potion",
        image: "items/potion.png",
        description: "Restores health.",
        timer: 0,
        cooldown: 12,
        onUse: function (player, enemy) {
            player.heal(5)
        }
    },
    {
        id: "dagger",
        name: "Rusty Dagger",
        image: "items/dagger.png",
        description: "A fast weapon with a chance to cause bleeding.",
        timer: 0,
        cooldown: 7,
        onUse: function (player, enemy) {
            enemy.attack(5);
        }
    },
    {
        id: "bow",
        name: "Hunter's Bow",
        image: "items/bow.png",
        description: "A ranged weapon.",
        timer: 0,
        cooldown: 15,
        onUse: function (player, enemy) {
            enemy.attack(15);
        }
    },
    {
        id: "helmet",
        name: "Iron Helmet",
        image: "items/helmet.png",
        description: "Provides a small amount of shield.",
        timer: 0,
        cooldown: 8,
        onUse: function (player, enemy) {
            player.shield += 5
        }
    },
    {
        id: "mana_crystal",
        name: "Mana Crystal",
        image: "items/mana_crystal.png",
        description: "Generates mana over time.",
        timer: 0,
        cooldown: 9,
        onUse: function (player, enemy) {
            player.addMana(10)
        }
    },
    {
        id: "fire_staff",
        name: "Fire Staff",
        image: "items/fire_staff.png",
        description: "Casts a fireball that burns the enemy. Requires mana.",
        timer: 0,
        cooldown: 13,
        onUse: function (player, enemy) {
            if (player.spendMana(10)) {
                enemy.attack(20)
            }
        }
    },
    {
        id: "spiked_armor",
        timer: 0,
        cooldown: 5,
        name: "Spiked Armor",
        image: "items/spiked_armor.png",
        description: "Reflects a portion of damage back to the attacker.",
        onUse: function (player, enemy, attack) {
            enemy.attack(parseInt((attack * 0.2) + ""));
        }
    },
    {
        id: "poison_vial",
        timer: 0,
        cooldown: 1,
        name: "Poison Vial",
        image: "items/poison_vial.png",
        description: "Applies poison to the enemy with each attack.",
        onUse: function (player, enemy) {
            enemy.attack(1);
        }
    }
];

// Request available items
app.get("/api/items", (req, res) => {
    res.json(items);
});

// Receive player's choice and return a static battle
app.post("/api/round", (req, res) => {
    const { heroName, round, build, selectedItem } = req.body ?? {};

    if (!Array.isArray(build) || !Number.isInteger(round)) {
        return res.status(400).json({ error: "Expected build (array of item IDs) and round (integer)." });
    }

    // Ignore unknown item IDs
    const buildIds = build.filter(isKnownItemId);

    console.log("Build:", buildIds);

    let enemy = getEnemy(heroName, round, buildIds.length)
    let player = req.body
    player.attack = getAttacked
    player.health = 100
    player.shield = 0
    player.build = getItemsFromIDs(buildIds)
    player.maxMana = MAX_MANA
    player.mana = START_MANA
    player.addMana = addMana
    player.spendMana = spendMana
    player.heal = getHealed

    console.log("Received round:", round);
    console.log("Player:", heroName);
    console.log("Selected item:", selectedItem);

    console.log("player Build:", player.build);
    console.log("Enemy build: ", enemy.build)
    let result = battle(player, enemy) ? "win" : "loose"
    console.log("Result: ", result);
    recordResult(heroName, round, result === "win");
    recordBuild(heroName, round, buildIds);

    res.json({
        enemyName: enemy.enemyName,
        enemyBuild: enemy.build,
        result: result
    });
});

function isKnownItemId(id) {
    return items.some(item => item.id === id);
}

function getItemsFromIDs(build) {
    let found = [];
    for (let i = 0; i < items.length; i++) {
        for (let j = 0; j < build.length; j++) {
            if (items[i].id === build[j]) {
                // Copy the item so its timer isn't shared with other fighters
                found.push({ ...items[i] });
                console.log("Found item: ", items[i]);
            }
        }
    }
    return found;
}

function battle(player, enemy) {

    for (let item of player.build) {
        //console.log("item ve foru p:", item);
        item.timer = item.cooldown ?? Infinity;
    }
    for (let item of enemy.build) {
        //console.log("item ve foru e:", item);
        item.timer = item.cooldown ?? Infinity;
    }

    const TICK = 1;
    let time = 0;

    while (true) {
        time += TICK;
        for (let item of player.build) {
            item.timer -= TICK;
            if (item.timer <= 0) {
                item.onUse(player, enemy)
                item.timer += item.cooldown;
            }
        }

        for (let item of enemy.build) {
            item.timer -= TICK;
            if (item.timer <= 0) {
                item.onUse(enemy, player)
                item.timer += item.cooldown;
            }
        }

        if (player.health <= 0) return false;
        if (enemy.health <= 0) return true;

        if (time > 5000) {
            console.log("overtime")
            return player.health > enemy.health;
        }
    }
}

// Enemy is a build of another player from the same round.
// If no such build exists yet, a random enemy is generated instead.
function getEnemy(heroName, round, numberOfItems) {
    const stored = getRandomStoredBuild(heroName, round);

    if (stored) {
        const build = getItemsFromIDs(stored.build.filter(isKnownItemId));
        if (build.length > 0) {
            return createFighter(stored.name, build);
        }
    }

    return getRandomEnemy(numberOfItems);
}

function getRandomEnemy(numberOfItems) {
    return createFighter("Evil goblin", getRandomItems(numberOfItems));
}

function createFighter(name, build) {
    return {
        enemyName: name,
        health: 100,
        shield: 0,
        maxMana: MAX_MANA,
        mana: START_MANA,
        addMana: addMana,
        spendMana: spendMana,
        attack: getAttacked,
        heal: getHealed,
        build: build
    }
}

function getAttacked(hit, items) {
    // zkontroluje itemy ktere reaguji na hit od hrace v backbacku
    // Shield absorbs damage first, the rest hits health
    const absorbed = Math.min(this.shield, hit);
    this.shield -= absorbed;
    this.health -= hit - absorbed;
}

function getHealed(amount) {
    this.health += amount;
    if (this.health > 100) {
        this.health = 100;
    }
}

// Adds mana, capped at maxMana
function addMana(amount) {
    this.mana = Math.min(this.maxMana, this.mana + amount);
}

// Pays the cost and returns true if there is enough mana, otherwise returns false
function spendMana(cost) {
    if (this.mana < cost) return false;
    this.mana -= cost;
    return true;
}

function getRandomItems(count) {
    return Array.from({ length: count }, () =>
        // Copy the item so its timer isn't shared with other fighters
        ({ ...items[Math.floor(Math.random() * items.length)] })
    )
}

app.get("/api/leaderboard", (req, res) => {
    const top = [...leaderboard]
        .sort((a, b) => b.wins - a.wins)
        .slice(0, LEADERBOARD_SIZE);

    res.json(top);
});

app.listen(PORT, () => {
    console.log(`Demo server running at http://localhost:${PORT}`);
});