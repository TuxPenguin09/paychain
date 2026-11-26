import unittest

from models import AreaClass, Employee, Region
from services.rule_engine import get_minimum_wage_info

AS_OF = "2026-11-26"


class EmployeeModelTests(unittest.TestCase):
    def test_every_region_resolves_to_a_verified_wage_order(self):
        for region in Region:
            employee = Employee(
                address="0x0000000000000000000000000000000000000001",
                name="Test Worker",
                region=region,
                monthly_wage=8000,
            )
            info = get_minimum_wage_info(
                employee.region.value, employee.area_class.value, AS_OF
            )
            self.assertGreater(info["monthly"], 0, region.value)
            self.assertTrue(info["wage_order"], region.value)

    def test_area_class_defaults_to_cities(self):
        employee = Employee(
            address="0x0000000000000000000000000000000000000001",
            name="Test Worker",
            region=Region.NCR,
            monthly_wage=8000,
        )
        self.assertEqual(employee.area_class, AreaClass.CITIES)

    def test_area_classes_differ_where_the_order_has_two_tiers(self):
        cities = get_minimum_wage_info("VIII", "cities", AS_OF)
        other = get_minimum_wage_info("VIII", "other", AS_OF)
        self.assertEqual(cities["monthly"], 6400)
        self.assertEqual(other["monthly"], 5800)


if __name__ == "__main__":
    unittest.main()
