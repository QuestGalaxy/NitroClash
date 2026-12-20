"""Headless round trip of FBX articulated geometry, in metres."""

import bpy as b
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
for i in ("", "1", "2"):
    b.ops.wm.read_factory_settings(use_empty=True)
    b.ops.import_scene.fbx(
        filepath=str(repo / f"game/NitroClash/Assets/Art/Havoc/Havoc{i}.fbx")
    )
    nodes = b.context.scene.objects
    assert set(nodes.keys()) == {
        "Chassis",
        "Turret",
        "FrontLeft",
        "FrontRight",
        "RearLeft",
        "RearRight",
    }
    a, bx = nodes["FrontLeft"], nodes["RearLeft"]
    assert abs((a.location - bx.location).length - 2.86) < 0.002
    assert all(ob.scale.x > 0.99 and ob.scale.x < 1.01 for ob in nodes)
    assert abs(nodes["Turret"].location.z - 1.9) < 0.002
    assert len(nodes["Chassis"].material_slots) >= 10
    print(
        "FBX",
        i or "0",
        "wheelbase",
        (a.location - bx.location).length,
        "materials",
        nodes["Chassis"].data.materials.keys(),
    )
