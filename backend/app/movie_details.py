"""Story and credits for the sample movies, keyed by movie name.

Every title, name and plot here is invented. Used by seed.py, and by db.init()
to fill in movies that were added before these columns existed.
"""

# synopsis, release date, director, producer, writer, cast
DETAILS = {
    "Night Harbor": (
        "Captain Mara Voss has run the last ferry across Calder Bay for twenty years. On the night a storm "
        "is due to close the harbor for good, a stranger pays triple fare to be taken over before midnight, "
        "and Mara learns what he is running from.",
        "2026-03-13", "Ines Okafor-Lindqvist", "Teodor Marsh", "Ines Okafor-Lindqvist and Paul Reyes",
        ["Delphine Arkwright", "Tobias Renner", "Junko Maddox", "Caleb Strand"],
    ),
    "The Glass Orchard": (
        "When their father falls ill, three sisters who haven't spoken in years return to the family apple "
        "orchard. To save it from the bank they must pick one last harvest together, and decide what the "
        "land means to each of them.",
        "2025-10-10", "Marguerite Faulk", "Anneliese Brandt", "Rosalind Ede",
        ["Winifred Castellan", "Odessa Ruiz", "Hana Lindgren", "Gideon Pryce"],
    ),
    "Red Comet": (
        "Astronomers tracking a comet that should have swung past Earth watch it slow, turn and begin to "
        "come back. With eleven days to impact, a disgraced physicist and a launch-pad engineer race to "
        "reach it before anyone decides what to do about it.",
        "2026-06-05", "Dario Anselmo", "Priya Venkataraman and Lars Oyelaran", "Dario Anselmo and Mei-Lin Okoro",
        ["Cassian Wolfe", "Ayesha Brandvold", "Emeka Halloran", "Sunniva Tate"],
    ),
    "Paper Kingdoms": (
        "A fox folded from a single sheet of paper wakes in a world made entirely of origami and sets out to "
        "find whoever made it. Along the way it meets paper dragons, cranes and a very opinionated boat.",
        "2025-12-19", "Yuki Brennan-Adeyemi", "Oskar Fenwick", "Yuki Brennan-Adeyemi and Clementine Ashe",
        ["Pip Larkspur", "Nadia Okonkwo-Reed", "Bram Tollefsen", "Ottilie Marsh"],
    ),
    "Low Tide": (
        "In the small town of Gull Point, two clam diggers have feuded over the same mudflat for thirty years. "
        "When a developer offers to buy the flat, they must work together, and neither can stand it.",
        "2026-04-24", "Barnaby Quill", "Henrietta Sloane", "Barnaby Quill and Dolores Katz",
        ["Fergus Albright", "Marisol Teague", "Wendell Osei", "Greta Halvorsen"],
    ),
    "Saturn's Children": (
        "On a station circling Saturn's rings, a generation has grown up never seeing rain or open sky. When "
        "a supply ship brings the first message from Earth in nine years, five teenagers decide to find out "
        "what they were born to inherit.",
        "2026-08-07", "Theodora Ibarra", "Magnus Delacroix", "Theodora Ibarra and Kwame Lindholm",
        ["Isolde Brandt", "Rafferty Cole", "Zainab Okeke", "Linus Marchetti", "Petra Vance"],
    ),
    "The Lantern Keeper": (
        "The lighthouse at Skerry Point has been empty for fifteen years, yet every night its lamp turns. A "
        "coast guard investigator sent to settle the question finds a logbook that was written in her own "
        "handwriting.",
        "2026-09-18", "Ottoline Reyes-Fairbanks", "Jasper Mbeki", "Ottoline Reyes-Fairbanks",
        ["Leonora Quist", "Marcus Adeyemi", "Fenella Crowe", "Ivo Brandl"],
    ),
    "Second Serve": (
        "Former champion Walt Ferreira coaches nobody and plays only against the wall of a public court in "
        "Queens. When a fifteen-year-old with a terrible grip and an impossible serve starts showing up, he "
        "gets one more season.",
        "2026-05-22", "Colette Abernathy", "Ravi Thornbury and Beatrix Lund", "Colette Abernathy and Silas Obi",
        ["Augustin Moreau", "Tamsin Okoye", "Dashiell Kerr", "Philippa Nakamura"],
    ),
    "Hollow Creek": (
        "After a spring flood, the residents of Hollow Creek find their dead ends are no longer where they "
        "were. As the water rises again, a county surveyor realizes the town has been mapped wrong on purpose.",
        "2026-10-30", "Evander Slate", "Marigold Thorne", "Evander Slate and Noor Castellanos",
        ["Rowan Delgado", "Sabine Holloway", "Eamon Teixeira", "Lucinda Pryor"],
    ),
    "Midnight Bodega": (
        "Salim works the overnight shift at a corner store with one cat, one broken ice machine and a steady "
        "line of customers who all seem to need something stranger than the last. Dawn is eight hours away.",
        "2026-02-06", "Amara Whitlock", "Dmitri Ossei", "Amara Whitlock and Cormac Bell",
        ["Idris Calloway", "Beatriz Nowak", "Hamish Adjei", "Colleen Takahashi"],
    ),
    "Atlas of Us": (
        "Two rival mapmakers are hired to chart the same remote island from opposite shores. Each season they "
        "meet at the middle, argue about the coastline and redraw what they find, and over a decade the maps "
        "turn into letters.",
        "2026-02-13", "Leopold Achterberg", "Soledad Park", "Imogen Radcliffe",
        ["Philomena Voss", "Anders Kwabena", "Odalys Brennan", "Tristan Ibe"],
    ),
}

COLUMNS = ("synopsis", "release_date", "director", "producer", "writer", "cast_members")
