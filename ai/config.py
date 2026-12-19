"""
StrikeSense PS08 — Central Configuration & Constants (Rule R3: Given Data Only).
Assertion-only constants follow Addendum A1 and are never displayed directly in the UI.
"""
from pathlib import Path
import re

# Rule R3 hard switch — MUST remain False; never read as True anywhere.
ALLOW_ENRICHMENT = False
SEED = 42

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
DOCS_DIR = REPO_ROOT / "docs"
DOCS_DATA_DIR = DOCS_DIR / "data"
DOC_OUT_DIR = REPO_ROOT / "documentation"
WORK_DIR = REPO_ROOT / "work"

# Exact R5 honesty disclaimer (required on Radar, Simulator, About, Verdict)
R5_STATEMENT = (
    "Estimate from voluntarily reported FAA strike records. "
    "Decision support only, not a guarantee."
)

# Section 4.1 SHA-256 verification assertions (Addendum A1: assertion-only)
EXPECTED_FILES = {
    "ROWS": {
        "filename": "wildlife_strike_rows_1990_2026_csv.gz",
        "sha256": "dc01026bf2f1f8931b707c5437eb7dcad64fcd4ec79e069049f6ed122ab4b9e5",
        "role": "modelling",
    },
    "AGG2": {
        "filename": "wildlife_strikes_by_airport.csv",
        "sha256": "8646ff4272a98148db0d642fdae116d4b661593940a05fabf497909fd868ac44",
        "role": "reconciliation",
    },
    "AGG1": {
        "filename": "wildlife_strikes_by_year.csv",
        "sha256": "4b489030f59829156bd0b4b4a19503762375b194aca9b481f7e466eb47833842",
        "role": "reconciliation",
    },
    "AGG3": {
        "filename": "wildlife_top_species.csv",
        "sha256": "92684a45bd87b6d7fbb6b533832d3e14c87540678bd980989b05c7ce45940cff",
        "role": "reconciliation",
    },
}

# Fixed categorical orderings
DAMAGE_CODES = ["N", "M", "M?", "S", "D", "U"]
DAMAGE_INDEX = {c: i for i, c in enumerate(DAMAGE_CODES)}
DAMAGING_SET = {"M", "M?", "S", "D"}
SERIOUS_SET = {"S", "D"}

ERAS = ["1990-2009", "2010-2025"]

US_STATES_DC = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
    "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
    "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
    "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
    "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC",
}
assert len(US_STATES_DC) == 51
US_TERRITORIES = {"PR", "VI", "GU", "MP", "AS", "UM"}

# Section 4.4 visible keyword taxonomy for the 15 required species groups
SPECIES_GROUP_ORDER = [
    "Gulls",
    "Waterfowl",
    "Raptors",
    "Vultures",
    "Doves/Pigeons",
    "Swallows/Swifts",
    "Songbirds",
    "Shorebirds",
    "Herons/Cranes",
    "Other birds",
    "Unknown bird",
    "Bats",
    "Mammals",
    "Reptiles",
    "Other",
]

SPECIES_GROUP_RULES = {
    "Unknown bird": [r"^unknown bird"],
    "Doves/Pigeons": [r"(?<!pigeon )\bdoves?\b", r"\bpigeons?\b(?! guillemot)"],
    "Bats": [
        r"\bbats?\b", r"\bmicrobats?\b", r"\bmegabats?\b", r"\bflying fox(es)?\b",
        r"\bpipistrelles?\b", r"\bmyotis\b", r"\bserotines?\b",
    ],
    "Reptiles": [
        r"\bsnakes?\b", r"\brattlesnakes?\b", r"\bkingsnakes?\b", r"\bmoccasins?\b",
        r"\bturtles?\b", r"\btortoises?\b", r"\bterrapins?\b", r"\bcooters?\b", r"\bsliders?\b",
        r"\biguanas?\b", r"\balligators?\b", r"\bcaimans?\b", r"\bcrocodiles?\b",
        r"\blizards?\b", r"\bgeckos?\b", r"\bskinks?\b", r"\banoles?\b", r"\breptiles?\b",
    ],
    "Vultures": [r"\bvultures?\b", r"\bcondors?\b"],
    "Raptors": [
        r"\b(?<!night)hawks?\b", r"\beagles?\b", r"\bfalcons?\b", r"\bkestrels?\b",
        r"\bospreys?\b", r"\bowls?\b", r"\bharriers?\b", r"\bkites?\b", r"\bcaracaras?\b",
        r"\bmerlins?\b", r"\bgoshawks?\b", r"\baccipiters?\b", r"\bbuzzards?\b",
        r"\braptors?\b", r"\bgyrfalcons?\b",
    ],
    "Gulls": [r"\bgulls?\b", r"\bkittiwakes?\b"],
    "Waterfowl": [
        r"\bducks?\b", r"\bgoose\b", r"\bgeese\b", r"\bswans?\b", r"\bmallards?\b",
        r"\bteals?\b", r"\bpintails?\b", r"\bshovelers?\b", r"\bwigeons?\b", r"\bgadwalls?\b",
        r"\bscaup\b", r"\bscoters?\b", r"\bmergansers?\b", r"\bgoldeneyes?\b", r"\bbuffleheads?\b",
        r"\bcanvasbacks?\b", r"\bredheads?\b", r"\beiders?\b", r"\bbrants?\b", r"\bwaterfowl\b",
        r"\bshelducks?\b", r"\bpochards?\b",
    ],
    "Swallows/Swifts": [r"\bswallows?\b", r"\bswifts?\b", r"\bmartins?\b"],
    "Herons/Cranes": [
        r"\bherons?\b", r"\begrets?\b", r"\bbitterns?\b", r"\bcranes?\b",
        r"\bibis(es)?\b", r"\bstorks?\b", r"\bspoonbills?\b",
    ],
    "Shorebirds": [
        r"\bkilldeer\b", r"\bplovers?\b", r"\bsandpipers?\b", r"\bcurlews?\b", r"\bsnipes?\b",
        r"\bgodwits?\b", r"\bdowitchers?\b", r"\byellowlegs\b", r"\bturnstones?\b", r"\bwhimbrels?\b",
        r"\bavocets?\b", r"\bstilts?\b", r"\boystercatchers?\b", r"\bdunlins?\b", r"\bsanderlings?\b",
        r"\bknots?\b", r"\bphalaropes?\b", r"\bwoodcocks?\b", r"\bwillets?\b", r"\btattlers?\b",
        r"\bsurfbirds?\b", r"\bruffs?\b", r"\bstints?\b", r"\bshorebirds?\b", r"\blapwings?\b",
        r"\bdotterels?\b", r"\bjacanas?\b", r"\bthick-knees?\b", r"\bpratincoles?\b", r"\bstone-curlews?\b",
    ],
    "Songbirds": [
        r"\bsparrows?\b", r"\bfinch(es)?\b", r"\bgoldfinch(es)?\b", r"\bchaffinch(es)?\b",
        r"\bblackbirds?\b", r"\blarks?\b", r"\bstarlings?\b", r"\bmeadowlarks?\b",
        r"\brobins?\b", r"\bthrush(es)?\b", r"\bwarblers?\b", r"\bcrows?\b", r"\bravens?\b",
        r"\bmagpies?\b", r"\bjays?\b", r"\bwaxwings?\b", r"\bkingbirds?\b", r"\bflycatchers?\b",
        r"\bcatbirds?\b", r"\bjuncos?\b", r"\bvireos?\b", r"\bcowbirds?\b", r"\bpipits?\b",
        r"\bkinglets?\b", r"\bbuntings?\b", r"\byellowthroats?\b", r"\bgrackles?\b", r"\borioles?\b",
        r"\btanagers?\b", r"\bgrosbeaks?\b", r"\bcardinals?\b", r"\btowhees?\b", r"\bwrens?\b",
        r"\bchickadees?\b", r"\btitmice\b", r"\btitmouse\b", r"\bnuthatch(es)?\b", r"\bcreepers?\b",
        r"\bgnatcatchers?\b", r"\bmockingbirds?\b", r"\bthrashers?\b", r"\bbluebirds?\b",
        r"\bphoebes?\b", r"\bpewees?\b", r"\bshrikes?\b", r"\bredstarts?\b", r"\bovenbirds?\b",
        r"\bwaterthrush(es)?\b", r"\bchats?\b", r"\bsiskins?\b", r"\bcrossbills?\b", r"\bredpolls?\b",
        r"\blongspurs?\b", r"\bbobolinks?\b", r"\bdickcissels?\b", r"\bweavers?\b", r"\bmunias?\b",
        r"\bmynas?\b", r"\bmynahs?\b", r"\bbulbuls?\b", r"\bwagtails?\b", r"\bwheatears?\b",
        r"\bcanar(y|ies)\b", r"\bseedeaters?\b", r"\bgrassquits?\b", r"\bbananaquits?\b",
        r"\bperching birds?\b", r"\bpasserines?\b", r"\bsongbirds?\b", r"\bsolitaire\b",
        r"\bveery\b", r"\bparulas?\b", r"\bphainopepla\b", r"\bverdin\b", r"\bbushtit\b",
        r"\bwrentit\b", r"\bdipper\b", r"\bpyrrhuloxia\b", r"\bskylark\b", r"\bjackdaw\b",
        r"\brook\b", r"\bchough\b", r"\bdrongos?\b", r"\bwhite-eye\b", r"\bmannikins?\b",
        r"\bwaxbills?\b", r"\bkiskadees?\b", r"\bsilverbill\b", r"\bwidowbird\b", r"\bwhydah\b",
        r"\bhoneyeater\b", r"\bsunbird\b", r"\baccentor\b", r"\bstonechat\b", r"\bwhinchat\b",
        r"\bbluethroat\b", r"\bnightingale\b", r"\bredwing\b", r"\bfieldfare\b", r"\bgoldcrest\b",
        r"\bchiffchaff\b", r"\bblackcap\b", r"\bwhitethroat\b", r"\bdunnock\b", r"\bbrambling\b",
        r"\blinnet\b", r"\byellowhammer\b", r"\bserin\b", r"\beuphonia\b", r"\btroupial\b",
        r"\bcacique\b", r"\boropendola\b", r"\belaenia\b", r"\bbecard\b", r"\bparrotfinch(es)?\b",
    ],
    "Mammals": [
        r"\bdeer\b", r"\bcoyotes?\b", r"\bfox(es)?\b", r"\bskunks?\b", r"\brabbits?\b",
        r"\bhares?\b", r"\bjackrabbits?\b", r"\bcottontails?\b", r"\bopossums?\b",
        r"\bwoodchucks?\b", r"\bmarmots?\b", r"\braccoons?\b", r"\bprairie dogs?\b",
        r"\bdogs?\b", r"\bcats?\b", r"\barmadillos?\b", r"\bmuskrats?\b", r"\bsquirrels?\b",
        r"\bporcupines?\b", r"\bbadgers?\b", r"\bbeavers?\b", r"\bminks?\b", r"\botters?\b",
        r"\belk\b", r"\bwapiti\b", r"\bmoose\b", r"\bcaribou\b", r"\bpronghorns?\b",
        r"\bcattle\b", r"\bhorses?\b", r"\bswine\b", r"\bpigs?\b", r"\bpeccar(y|ies)\b",
        r"\bbears?\b", r"\bsheep\b", r"\bbobcats?\b", r"\bweasels?\b", r"\brats?\b",
        r"\bgophers?\b", r"\bmongooses?\b", r"\bnutrias?\b", r"\bcoypus?\b", r"\bseals?\b",
        r"\bmammals?\b", r"\blagomorphs?\b", r"\bchipmunks?\b", r"\bmoles?\b", r"\bshrews?\b",
        r"\bvoles?\b", r"\bmice\b", r"\bmouse\b", r"\bwolves\b", r"\bwolf\b", r"\bcougars?\b",
        r"\bpumas?\b", r"\blynx\b", r"\bgoats?\b", r"\bbison\b", r"\bbuffalo\b", r"\bboars?\b",
        r"\bferrets?\b", r"\bmartens?\b", r"\bcoatimundis?\b", r"\bcoatis?\b", r"\bmonkeys?\b",
        r"\bantelope\b", r"\bgroundhogs?\b", r"\bpikas?\b", r"\bdonkeys?\b", r"\bburros?\b",
        r"\bllamas?\b", r"\bcamels?\b", r"\brodents?\b", r"\bcarnivores?\b", r"\bcanids?\b",
        r"\bfelids?\b", r"\bmustelids?\b",
    ],
    "Other birds": [
        r"\bterns?\b", r"\bskimmers?\b", r"\bnodd(y|ies)\b", r"\bjaegers?\b", r"\bskuas?\b",
        r"\bnighthawks?\b", r"\bnightjars?\b", r"\bpoorwills?\b", r"\bwhip-poor-wills?\b",
        r"\bchuck-will\b", r"\bpauraques?\b", r"\bcormorants?\b", r"\bpelicans?\b",
        r"\bgrebes?\b", r"\bloons?\b", r"\balbatross(es)?\b", r"\bshearwaters?\b",
        r"\bpetrels?\b", r"\bfulmars?\b", r"\bwoodpeckers?\b", r"\bflickers?\b",
        r"\bsapsuckers?\b", r"\bhummingbirds?\b", r"\bkingfishers?\b", r"\bcuckoos?\b",
        r"\broadrunners?\b", r"\banis?\b", r"\bparrots?\b", r"\bparakeets?\b",
        r"\bbudgerigars?\b", r"\bamazons?\b", r"\bmacaws?\b", r"\bcockatoos?\b",
        r"\bturkeys?\b", r"\bpheasants?\b", r"\bgrouse\b", r"\bquails?\b", r"\bpartridges?\b",
        r"\bptarmigans?\b", r"\bprairie chickens?\b", r"\bchukars?\b", r"\bpeafowls?\b",
        r"\bguineafowls?\b", r"\bchickens?\b", r"\bbobwhites?\b", r"\bcoots?\b", r"\brails?\b",
        r"\bsoras?\b", r"\bgallinules?\b", r"\bmoorhens?\b", r"\blimpkins?\b", r"\banhingas?\b",
        r"\btropicbirds?\b", r"\bfrigatebirds?\b", r"\bboob(y|ies)\b", r"\bgannets?\b",
        r"\bmurres?\b", r"\bmurrelets?\b", r"\bpuffins?\b", r"\bguillemots?\b", r"\bauks?\b",
        r"\bauklets?\b", r"\bdovekies?\b", r"\brazorbills?\b", r"\bflamingos?\b",
        r"\bbee-eaters?\b", r"\bhoopoes?\b", r"\brollers?\b", r"\btrogons?\b", r"\bpenguins?\b",
        r"\bfrancolins?\b", r"\bchachalacas?\b", r"\bcurassows?\b", r"\bguans?\b",
        r"\btinamou\b", r"\bpotoos?\b", r"\bfrogmouths?\b", r"\bfowls?\b", r"\bbirds?\b",
        r"\bmegapodes?\b", r"\bshags?\b",
    ],
}
COMPILED_SPECIES_RULES = [
    (grp, [re.compile(pat, re.IGNORECASE) for pat in pats])
    for grp, pats in SPECIES_GROUP_RULES.items()
]

# Section 5.2 RadarNet exact 20 features (strictly <= t-1)
RADAR_FEATURES = [
    "n_l1", "n_l2", "n_l3",
    "d_l1", "d_l2", "d_l3",
    "s_l1", "s_l2", "s_l3",
    "dshare_l1",
    "n_r3", "n_r5", "d_r3", "d_r5",
    "exp_dyr", "exp_n",
    "unkd_l1", "unks_l1",
    "nat_n_l1", "nat_d_l1",
]
# Every count-valued input gets log1p before scaling
RADAR_LOG1P_FEATURES = [
    "n_l1", "n_l2", "n_l3",
    "d_l1", "d_l2", "d_l3",
    "s_l1", "s_l2", "s_l3",
    "n_r3", "n_r5", "d_r3", "d_r5",
    "exp_n", "nat_n_l1",
]
RADAR_LOG1P_INDICES = [RADAR_FEATURES.index(f) for f in RADAR_LOG1P_FEATURES]

FORBIDDEN_INPUTS = {
    "incident_year", "year", "fatalities", "fatalities_num", "has_fatality",
    "n_reports", "n_damaging", "n_serious", "y_damage", "y_serious",
    "damage_level", "damage_level_clean", "is_damaging", "is_serious",
}

# Section 7 permutation importance families
RADAR_PERM_FAMILIES = {
    "Recent history": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    "Long-run track record": [14, 15],
    "Report volume": [0, 1, 2, 10, 11, 15],
    "Data quality": [16, 17],
    "National context": [18, 19],
}

# Disjoint occlusion families for Radar "Why" bars & S4 Devil's Advocate
RADAR_OCCLUSION_FAMILIES = {
    "Recent damaging": [3, 4, 5, 6, 7, 8, 9, 12, 13],
    "Recent volume": [0, 1, 2, 10, 11],
    "Long-run record": [14, 15],
    "Data quality": [16, 17],
    "National context": [18, 19],
}

# v4 "CRUSH" EDITION — 25 additional strictly-past (<= t-1) features (45 total; see docs/data/feature_catalog.md)
RADAR_V4_EXTRA_FEATURES = [
    "n_l4", "n_l5",
    "d_l4", "d_l5",
    "ewm_n_a04", "ewm_d_a04", "ewm_y_a04",
    "dshare_r3", "dshare_r5",
    "known_dshare_l1", "known_dshare_r3",
    "n_trend_3v5", "d_trend_3v5",
    "y_streak_pos", "years_since_dmg",
    "yrs_active_hist", "exp_d_mean",
    "unkd_r3", "unks_r3",
    "sp_highrisk_r3", "sp_highrisk_n_r3", "sp_gulls_r3", "sp_doves_song_r3",
    "state_d_rate_l1_loo", "state_n_mean_l1_loo",
]
RADAR_V4_FEATURES = RADAR_FEATURES + RADAR_V4_EXTRA_FEATURES
RADAR_V4_LOG1P_FEATURES = RADAR_LOG1P_FEATURES + [
    "n_l4", "n_l5",
    "d_l4", "d_l5",
    "ewm_n_a04", "ewm_d_a04",
    "y_streak_pos", "yrs_active_hist", "exp_d_mean",
    "sp_highrisk_n_r3", "state_n_mean_l1_loo",
]
RADAR_V4_LOG1P_INDICES = [RADAR_V4_FEATURES.index(f) for f in RADAR_V4_LOG1P_FEATURES]

# Disjoint 6-family occlusion partition over all 45 v4 features (every index 0..44 covered once)
RADAR_V4_OCCLUSION_FAMILIES = {
    "Recent damaging": [3, 4, 5, 6, 7, 8, 9, 12, 13, 22, 23, 25, 26, 27, 28, 29, 30, 32],
    "Recent volume": [0, 1, 2, 10, 11, 20, 21, 24, 31],
    "Long-run & streaks": [14, 15, 33, 34, 35, 36],
    "Wildlife hazard mix": [39, 40, 41, 42],
    "Data quality": [16, 17, 37, 38],
    "State & national context": [18, 19, 43, 44],
}

# Physical monotonicity constraints for tree models (+1 damaging intensity, -1 years since damaging)
_MONO_POS = {
    "d_l1", "d_l2", "d_l3", "d_l4", "d_l5",
    "d_r3", "d_r5", "ewm_d_a04", "ewm_y_a04",
    "exp_dyr", "exp_d_mean", "y_streak_pos", "sp_highrisk_n_r3",
}
_MONO_NEG = {"years_since_dmg"}
RADAR_V4_MONOTONE_CST = [
    1 if f in _MONO_POS else (-1 if f in _MONO_NEG else 0)
    for f in RADAR_V4_FEATURES
]

# Pre-registered AI-2 slice definitions (computed strictly from TRAIN; zero TEST peeking)
NONTRIVIAL_PRIOR_BOUNDS = (0.15, 0.85)
SMALL_AIRPORT_QUANTILE = 0.50
TOPK_INSPECTION_GRID = [10, 25, 50, 75, 100, 150, 200]
HIGH_HAZARD_GROUPS = {"Waterfowl", "Vultures", "Raptors", "Mammals", "Herons/Cranes"}
SMALL_BIRD_GROUPS = {"Doves/Pigeons", "Songbirds", "Swallows/Swifts"}

# Splits
RADAR_TRAIN_YEARS = (2000, 2021)
RADAR_VALID_YEARS = (2022, 2023)
RADAR_TEST_YEARS = (2024, 2025)
RADAR_FORECAST_YEAR = 2026

IMPACT_TRAIN_YEARS = (2010, 2021)
IMPACT_VALID_YEARS = (2022, 2023)
IMPACT_TEST_YEARS = (2024, 2025)
IMPACT_MIN_SPECIES_TRAIN = 30
IMPACT_AIRPORT_SMOOTHING = 20.0
IMPACT_MIN_AIRPORT_TRAIN = 50
