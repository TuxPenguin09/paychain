import unittest
from unittest.mock import Mock, patch

from web3 import Web3

with patch.object(Web3, "is_connected", return_value=False):
    from services.web3_service import PAYCHAIN_ABI, Web3Service


class Web3ServiceTestCase(unittest.TestCase):
    def test_employee_balances_abi_matches_contract_getter(self):
        contract = Web3().eth.contract(abi=PAYCHAIN_ABI)

        self.assertIn(
            "employeeBalances",
            [function.fn_name for function in contract.all_functions()],
        )
        function = contract.get_function_by_name("employeeBalances")
        self.assertEqual(function.abi["inputs"][0]["type"], "address")
        self.assertEqual(function.abi["outputs"][0]["type"], "uint256")

    def test_get_employee_balance_calls_contract_with_checksum_address(self):
        expected_address = Web3.to_checksum_address(
            "0x0000000000000000000000000000000000000001"
        )
        call = Mock(return_value=123)
        function = Mock()
        function.call = call
        functions = Mock()
        functions.employeeBalances.return_value = function

        service = Web3Service.__new__(Web3Service)
        service.contract = Mock(functions=functions)

        balance = service.get_employee_balance(
            "0x0000000000000000000000000000000000000001"
        )

        self.assertEqual(balance, 123)
        functions.employeeBalances.assert_called_once_with(expected_address)
        call.assert_called_once_with()

    def test_get_employee_balance_without_contract_returns_zero(self):
        service = Web3Service.__new__(Web3Service)
        service.contract = None

        self.assertEqual(
            service.get_employee_balance("0x0000000000000000000000000000000000000001"),
            0,
        )


if __name__ == "__main__":
    unittest.main()
