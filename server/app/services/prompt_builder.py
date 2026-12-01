from app.models.template import ArtTemplate

CATEGORY_SUBJECT_LOCKS: dict[str, str] = {
    "portrait": (
        "Preserve the exact facial geometry, identity, eye shape, expression, hair silhouette, "
        "clothing structure, and natural skin texture with realistic pores; zero artificial waxy smoothing."
    ),
    "street": (
        "Preserve architectural perspective, buildings, street geometry, signage layout, "
        "and primary human subjects while refining atmosphere, color harmony, and depth."
    ),
    "botanical": (
        "Preserve exact petal anatomy, leaf veins, stem placement, and organic silhouette "
        "while elevating translucent light, tonal clarity, and optical bokeh."
    ),
    "wildlife": (
        "Preserve exact animal posture, gaze, species markings, and natural fur or feather "
        "structure without anatomical distortion."
    ),
    "food": (
        "Preserve the exact dish, ingredients, plating geometry, portion size, garnishes, "
        "and tableware unchanged; enhance natural culinary texture, appetizing sheen, and lighting."
    ),
}

FIDELITY_RULES: dict[str, str] = {
    "high": (
        "CHANGE ONLY lighting, color grade, subtle optical depth, and micro-contrast. "
        "Keep subject identity, pose, proportions, framing, and background layout strictly faithful to the input photo."
    ),
    "balanced": (
        "Keep the primary subject, identity, and core composition clearly faithful to the input photo "
        "while richly elevating lighting direction, background separation, and editorial atmosphere."
    ),
    "creative": (
        "Honor the subject's likeness and core pose while allowing expressive stylistic rendering, "
        "painterly textures, or dramatic editorial environment relighting."
    ),
}


def build_studio_prompt(
    template: ArtTemplate | None,
    category: str,
    fidelity: str = "high",
    custom_prompt: str = "",
) -> str:
    """
    2026 GPT Image 1.5 structured layered editing prompt pipeline:
    [CHANGE] -> [PRESERVE / INVARIANT] -> [ADDITIONAL DIRECTION] -> [INTENDED USE].
    Avoids generic buzzwords and steers realism via real camera/lighting mechanics.
    """
    change_block = (
        template.prompt_base
        if template is not None
        else f"Transform lighting and color grade into refined editorial {category} studio photography."
    )
    subject_lock = CATEGORY_SUBJECT_LOCKS.get(category, CATEGORY_SUBJECT_LOCKS["portrait"])
    fidelity_rule = FIDELITY_RULES.get(fidelity, FIDELITY_RULES["high"])

    sections = [
        f"CHANGE: {change_block}",
        f"PRESERVE (INVARIANT): {subject_lock} {fidelity_rule}",
    ]

    if custom_prompt.strip():
        sections.append(f"ADDITIONAL ART DIRECTION: {custom_prompt.strip()}")

    sections.append(
        "INTENDED USE: Authentic editorial magazine photography with natural micro-textures, "
        "clean tonal separation, and physically plausible light falloff; no over-processed plastic artifacts."
    )
    return "\n".join(sections)
