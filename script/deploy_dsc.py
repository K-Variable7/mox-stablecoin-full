from moccasin.boa_tools import VyperContract  # pyright: ignore

from src import decentralized_stable_coin  # pyright: ignore


def deploy_dsc() -> VyperContract:
    return decentralized_stable_coin.deploy()


def moccasin_main() -> VyperContract:
    return deploy_dsc()
