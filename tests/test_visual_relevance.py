"""Unit tests for Wikimedia ImageDescription & ObjectName relevance scoring."""

from app.services.visual_service import ImageCandidate, _clean_html, score_image_relevance


def test_clean_html_and_relevance_scoring() -> None:
    cleaned = _clean_html('<p>A <b>rock formation</b> resembling a human <a href="#">face</a>.</p>')
    assert cleaned == "A rock formation resembling a human face."

    relevant = ImageCandidate(
        img_url="https://example.org/rock.jpg",
        license_info="CC-BY",
        attribution="Contributor",
        object_name="Pedra da Gavea rock face cliff",
        image_description="<p>Natural granite cliff pareidolia resembling a human face in Rio.</p>",
        categories="Pareidolia|Rock formations",
        width=1080,
        height=1350,
    )
    irrelevant_signature = ImageCandidate(
        img_url="https://example.org/sig.jpg",
        license_info="PUBLIC DOMAIN",
        attribution="Archive",
        object_name="Carl Sagan signature autograph",
        image_description="Scanned handwritten signature of Carl Sagan from letter.",
        categories="Signatures",
        width=600,
        height=200,
    )

    narration = "Human brains evolved to spot a human face inside rocks and clouds through pareidolia."
    s_rel = score_image_relevance(relevant, narration, "pareidolia face cliff", "Pareidolia")
    s_irr = score_image_relevance(irrelevant_signature, narration, "pareidolia face cliff", "Pareidolia")

    assert s_rel > 8.0
    assert s_irr < 0.0
    assert s_rel > s_irr
