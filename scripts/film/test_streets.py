"""Regression checks for props and striping in the shared Blender street set."""
import unittest
from streets import AVENUES, HALF_AVENUE, PIERS, SIGN, off_road, segments, sidewalk_sites

class StreetTest(unittest.TestCase):
    def test_old_conflicts_are_detected(self):
        self.assertFalse(off_road(-75,-11.1,.16,.16))
        self.assertFalse(off_road(-44,-21,.4,1.3))
        self.assertFalse(off_road(-63+7.2,-34,.16,.16))

    def test_footings_clear_all_lanes(self):
        for x in PIERS:
            self.assertTrue(off_road(x,-21,.4,1.3),x)
        for side in (-1,1):
            self.assertTrue(off_road(SIGN[0]+7.2*side,SIGN[1],.16,.16))
        for kind,x,y in sidewalk_sites():
            self.assertTrue(off_road(x,y,.16,.16),(kind,x,y))

    def test_spans_and_lane_stripes_clear_crossings(self):
        for x in AVENUES:
            if PIERS[0]<x<PIERS[-1]:
                self.assertIn(x-5,PIERS)
                self.assertIn(x+5,PIERS)
            for a,b in segments():
                self.assertTrue(b<x-HALF_AVENUE-2 or a>x+HALF_AVENUE+2)

if __name__=='__main__':
    unittest.main()
